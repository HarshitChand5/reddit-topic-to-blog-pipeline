import { getSnoowrapClient } from '../reddit/snoowrapClient';
import { expandQuery } from './queryExpander';
import { getRateLimiter } from '../reddit/rateLimiter';
import { getSearchCache } from '../reddit/cache';
import {
    tokenize,
    tokenizeWithSynonyms,
    multiGrams,
    nGrams,
    termFrequency,
    tfidf,
    buildDocFreq,
    cosineSimilarity,
    phraseCoverage,
    containsExactPhrase,
} from './nlp';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export interface RedditPost {
    id: string;
    title: string;
    selftext: string;
    subreddit: string;
    score: number;
    url: string;
    created_utc: number;
    link_flair_text: string | null;
    permalink: string;
}

interface RelevanceBreakdown {
    title: number;
    body: number;
    subreddit: number;
    engagement: number;
    phraseCov: number;
    final: number;
}

// ─────────────────────────────────────────────────────────────
// Subreddit Domain Mapping
// ─────────────────────────────────────────────────────────────

/**
 * Maps broad topic keywords to high-signal subreddits.
 * Used to boost relevance when a post appears in a domain-appropriate sub.
 */
const SUBREDDIT_DOMAINS: Record<string, string[]> = {
    // Tech / Programming
    'javascript': ['javascript', 'webdev', 'reactjs', 'node', 'nextjs', 'learnjavascript', 'typescript'],
    'typescript': ['typescript', 'javascript', 'webdev', 'reactjs', 'node', 'nextjs'],
    'react': ['reactjs', 'react', 'webdev', 'javascript', 'nextjs', 'frontend'],
    'nextjs': ['nextjs', 'reactjs', 'webdev', 'javascript', 'vercel'],
    'python': ['python', 'learnpython', 'django', 'flask', 'machinelearning', 'datascience'],
    'rust': ['rust', 'programming', 'learnrust'],
    'golang': ['golang', 'programming'],
    'css': ['css', 'webdev', 'frontend', 'web_design'],
    'html': ['html', 'webdev', 'frontend', 'web_design'],
    'node': ['node', 'javascript', 'webdev', 'backend'],
    'ai': ['artificialintelligence', 'machinelearning', 'deeplearning', 'chatgpt', 'openai', 'localllama'],
    'machine learning': ['machinelearning', 'datascience', 'deeplearning', 'artificialintelligence', 'learnmachinelearning'],
    'saas': ['saas', 'startups', 'entrepreneur', 'indiehackers', 'microsaas'],
    'startup': ['startups', 'entrepreneur', 'smallbusiness', 'indiehackers'],
    'crypto': ['cryptocurrency', 'bitcoin', 'ethereum', 'cryptomarkets', 'defi'],
    'fitness': ['fitness', 'bodybuilding', 'gym', 'xxfitness', 'running', 'loseit'],
    'gaming': ['gaming', 'pcgaming', 'games', 'truegaming', 'patientgamers'],
    'finance': ['personalfinance', 'investing', 'stocks', 'wallstreetbets', 'financialindependence'],
    'cooking': ['cooking', 'recipes', 'askculinary', 'mealprep', 'food'],
    'cars': ['cars', 'autos', 'cartalk', 'mechanics', 'whatcarshouldibuy'],
    'music': ['music', 'listentothis', 'hiphopheads', 'indieheads', 'wearethemusickmakers'],
};

/** Generic Q&A subs that are always somewhat relevant */
const QA_SUBS = new Set([
    'askreddit', 'explainlikeimfive', 'nostupidquestions', 'answers',
    'outoftheloop', 'askscience', 'askengineers', 'changemyview',
    'tooafraidtoask', 'doesanybodyelse',
]);

/** Generic/noise subs that should be penalized unless topic matches */
const GENERIC_SUBS = new Set([
    'all', 'popular', 'funny', 'pics', 'memes', 'aww', 'todayilearned',
    'showerthoughts', 'jokes', 'tifu', 'mildlyinteresting',
]);

/**
 * Score subreddit relevance for a given keyword. Returns 0–1.
 */
function scoreSubreddit(subreddit: string, keyword: string): number {
    const sub = subreddit.toLowerCase();
    const kw = keyword.toLowerCase();
    const kwTokens = tokenize(keyword);

    // Direct domain match
    for (const [domain, subs] of Object.entries(SUBREDDIT_DOMAINS)) {
        const domainTokens = tokenize(domain);
        const overlap = domainTokens.filter(t => kwTokens.includes(t)).length;
        if (overlap > 0 && overlap >= domainTokens.length * 0.5) {
            if (subs.includes(sub)) return 1.0;
        }
    }

    // Subreddit name contains keyword tokens
    const subTokens = sub.replace(/[_-]/g, ' ').split(/\s+/);
    const nameOverlap = kwTokens.filter(t => subTokens.some(st => st.includes(t) || t.includes(st))).length;
    if (nameOverlap > 0) return Math.min(0.7 + (nameOverlap / kwTokens.length) * 0.3, 1.0);

    // Q&A sub bonus
    if (QA_SUBS.has(sub)) return 0.3;

    // Generic/noise sub penalty
    if (GENERIC_SUBS.has(sub)) return 0.05;

    // Unknown sub — neutral
    return 0.15;
}

// ─────────────────────────────────────────────────────────────
// Core Relevance Scoring Engine
// ─────────────────────────────────────────────────────────────

/** Weights for single-word queries */
const WEIGHTS_SINGLE = {
    title: 0.50,
    body: 0.25,
    subreddit: 0.15,
    engagement: 0.10,
    phraseCov: 0.00,
};

/** Weights for multi-word queries (3+ tokens) — adds phrase coverage signal */
const WEIGHTS_MULTI = {
    title: 0.35,
    body: 0.25,
    subreddit: 0.10,
    engagement: 0.05,
    phraseCov: 0.25,
};

const RELEVANCE_THRESHOLD_SINGLE = 0.35;
const RELEVANCE_THRESHOLD_MULTI = 0.28;

/** Get the active threshold based on keyword token count */
export function getRelevanceThreshold(keyword: string): number {
    const kwTokens = tokenize(keyword);
    return kwTokens.length >= 3 ? RELEVANCE_THRESHOLD_MULTI : RELEVANCE_THRESHOLD_SINGLE;
}

/**
 * Calculate normalized 0–1 relevance score for a post.
 * Enhanced with: stemming, synonym expansion, TF-IDF, trigrams,
 * sliding-window phrase coverage, and dynamic weights for multi-word queries.
 */
export function calculateRelevanceScore(
    title: string,
    body: string,
    subreddit: string,
    postScore: number,
    keyword: string
): RelevanceBreakdown {
    // Keyword tokenization: use synonym expansion for richer matching
    const kwTokensBase = tokenize(keyword);
    const kwTokensExpanded = tokenizeWithSynonyms(keyword);
    const isMultiWord = kwTokensBase.length >= 3;
    const weights = isMultiWord ? WEIGHTS_MULTI : WEIGHTS_SINGLE;

    // Build keyword n-grams (bigrams + trigrams for multi-word)
    const kwGrams = isMultiWord
        ? multiGrams(kwTokensBase)
        : nGrams(kwTokensBase);
    const kwAllTokens = [...kwTokensExpanded, ...kwGrams];
    const kwTF = termFrequency(kwAllTokens);

    // --- Title ---
    const titleTokens = tokenize(title);
    const titleGrams = isMultiWord
        ? multiGrams(titleTokens)
        : nGrams(titleTokens);
    const titleAllTokens = [...titleTokens, ...titleGrams];
    const titleTF = termFrequency(titleAllTokens);

    let titleScore = cosineSimilarity(kwTF, titleTF);

    // Exact phrase bonus (stemmed)
    if (containsExactPhrase(title, keyword)) {
        titleScore = Math.min(titleScore + 0.40, 1.0);
    }
    // Partial token overlap bonus for multi-word
    if (isMultiWord) {
        const overlapCount = kwTokensBase.filter(kt =>
            titleTokens.some(tt => tt === kt || tt.includes(kt) || kt.includes(tt))
        ).length;
        const overlapRatio = overlapCount / kwTokensBase.length;
        if (overlapRatio >= 0.5 && overlapRatio < 1.0) {
            titleScore = Math.min(titleScore + overlapRatio * 0.15, 1.0);
        }
    }

    // --- Body (increased to 1500 chars) ---
    const bodySnippet = (body || '').slice(0, 1500);
    const bodyTokens = tokenize(bodySnippet);
    const bodyGrams = isMultiWord
        ? multiGrams(bodyTokens)
        : nGrams(bodyTokens);
    const bodyAllTokens = [...bodyTokens, ...bodyGrams];
    const bodyTF = termFrequency(bodyAllTokens);

    let bodyScore = cosineSimilarity(kwTF, bodyTF);
    if (containsExactPhrase(bodySnippet, keyword)) {
        bodyScore = Math.min(bodyScore + 0.25, 1.0);
    }

    // Penalty: topic only in body, not in title → incidental mention
    if (titleScore < 0.15 && bodyScore > 0.3) {
        bodyScore *= 0.6;
    }

    // --- Subreddit ---
    const subScore = scoreSubreddit(subreddit, keyword);

    // --- Engagement ---
    const engScore = postScore > 0 ? Math.min(Math.log10(postScore + 1) / 4, 1.0) : 0;

    // --- Phrase Coverage (multi-word only) ---
    let phraseCov = 0;
    if (isMultiWord) {
        const titleCov = phraseCoverage(kwTokensBase, titleTokens);
        const bodyCov = phraseCoverage(kwTokensBase, bodyTokens);
        // Take the best coverage between title and body
        phraseCov = Math.max(titleCov, bodyCov);
    }

    // --- Final weighted score ---
    const final = (
        weights.title * titleScore +
        weights.body * bodyScore +
        weights.subreddit * subScore +
        weights.engagement * engScore +
        weights.phraseCov * phraseCov
    );

    return {
        title: Math.round(titleScore * 100) / 100,
        body: Math.round(bodyScore * 100) / 100,
        subreddit: Math.round(subScore * 100) / 100,
        engagement: Math.round(engScore * 100) / 100,
        phraseCov: Math.round(phraseCov * 100) / 100,
        final: Math.round(final * 100) / 100,
    };
}

// ─────────────────────────────────────────────────────────────
// Search
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// Paginated Fetch Helper (FREE mode)
// ─────────────────────────────────────────────────────────────

/**
 * Fetch all pages of results from a Reddit JSON endpoint using cursor-based pagination.
 * Follows the `after` token until no more pages or `maxPages` is reached.
 */
async function fetchAllPages(
    baseUrl: string,
    headers: Record<string, string>,
    maxPages: number = 3,
    label: string = ''
): Promise<any[]> {
    const rateLimiter = getRateLimiter();
    const allResults: any[] = [];
    let after: string | null = null;
    let page = 0;

    while (page < maxPages) {
        // Wait for a rate limit slot before each request
        const hasSlot = await rateLimiter.waitForSlot(15000);
        if (!hasSlot) {
            console.warn(`  ⚠️  [FETCH] Rate limit timeout for ${label} page ${page + 1}, stopping pagination`);
            break;
        }

        const separator: string = baseUrl.includes('?') ? '&' : '?';
        const url: string = after
            ? `${baseUrl}${separator}after=${after}&limit=100`
            : `${baseUrl}${separator}limit=100`;

        try {
            const response: Response = await fetch(url, { headers });
            if (!response.ok) {
                console.warn(`  ⚠️  [FETCH] HTTP ${response.status} for ${label} page ${page + 1}`);
                break;
            }

            const data: any = await response.json();
            const children = data.data?.children || [];
            const posts = children.map((item: any) => item.data).filter(Boolean);
            allResults.push(...posts);

            after = data.data?.after || null;
            page++;

            console.log(`  📡 [FETCH] ${label} page ${page}: ${posts.length} posts${after ? ` (after: ${after})` : ' (end)'}`);

            if (!after || posts.length === 0) break;

            // Small delay between pages to be polite to Reddit
            if (page < maxPages) {
                await new Promise(resolve => setTimeout(resolve, 1200));
            }
        } catch (err) {
            console.warn(`  ⚠️  [FETCH] Error on ${label} page ${page + 1}:`, (err as Error).message);
            break;
        }
    }

    return allResults;
}

/**
 * Get domain-matched subreddits for a keyword from SUBREDDIT_DOMAINS.
 */
function getDomainSubreddits(keyword: string): string[] {
    const kwTokens = tokenize(keyword);
    const matchedSubs = new Set<string>();

    for (const [domain, subs] of Object.entries(SUBREDDIT_DOMAINS)) {
        const domainTokens = tokenize(domain);
        const overlap = domainTokens.filter(t => kwTokens.includes(t)).length;
        if (overlap > 0 && overlap >= domainTokens.length * 0.5) {
            subs.forEach(sub => matchedSubs.add(sub));
        }
    }

    return Array.from(matchedSubs);
}

// ─────────────────────────────────────────────────────────────
// Main Search (with full pagination)
// ─────────────────────────────────────────────────────────────

export async function searchReddit(keyword: string, limit: number = 50): Promise<{ posts: RedditPost[]; fromCache: boolean }> {
    const cache = getSearchCache<RedditPost[]>();
    const cacheKey = `search:${keyword.toLowerCase()}:${limit}`;

    const cached = cache.get(cacheKey);
    if (cached) return { posts: cached, fromCache: true };

    const rateLimiter = getRateLimiter();
    if (!rateLimiter.canMakeRequest()) {
        throw new Error(`Rate limit exceeded. Please try again shortly.`);
    }

    try {
        const apiMode = process.env.API_MODE?.toUpperCase() || 'FREE';
        let results: any[] = [];
        let totalRawFetched = 0;

        // ── LLM Query Expansion ──
        const expanded = await expandQuery(keyword);
        const searchKeyword = expanded.corrected; // Use corrected spelling

        if (apiMode === 'FREE') {
            const userAgent = process.env.REDDIT_USER_AGENT || 'reddit-intelligence-system/2.0.0';
            const headers = { 'User-Agent': userAgent, 'Accept': 'application/json' };

            console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
            console.log(`📡 [SEARCH] Starting parallel fetch for "${searchKeyword}" (limit: ${limit})`);
            console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

            // ── Phase 1: Use LLM-expanded queries for search ──
            // Build query list from LLM expansion + original
            const apiQueries: Array<{ q: string; label: string }> = [];
            for (let i = 0; i < expanded.queries.length; i++) {
                apiQueries.push({ q: expanded.queries[i], label: `llm-${i}` });
            }
            // Always include original keyword as fallback
            if (!expanded.queries.some(q => q.toLowerCase() === keyword.toLowerCase())) {
                apiQueries.push({ q: keyword, label: 'original' });
            }

            const searchConfigs = [
                { sort: 'relevance', t: 'all' },
                { sort: 'top', t: 'all' },
            ];

            // Build all first-page URLs
            const firstPageTasks: Array<{ url: string; label: string }> = [];
            for (const query of apiQueries) {
                for (const config of searchConfigs) {
                    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(query.q)}&sort=${config.sort}&t=${config.t}&limit=100`;
                    firstPageTasks.push({ url, label: `[${query.label}|${config.sort}|${config.t}]` });
                }
            }

            // Fetch ALL first pages in parallel
            const firstPageResults = await Promise.all(
                firstPageTasks.map(async (task) => {
                    try {
                        const response: Response = await fetch(task.url, { headers });
                        if (!response.ok) return { posts: [] as any[], after: null as string | null, label: task.label };
                        const data: any = await response.json();
                        const posts = (data.data?.children || []).map((item: any) => item.data).filter(Boolean);
                        const after: string | null = data.data?.after || null;
                        console.log(`  📡 [P1] ${task.label}: ${posts.length} posts${after ? ' (has more)' : ''}`);
                        return { posts, after, label: task.label };
                    } catch {
                        return { posts: [] as any[], after: null as string | null, label: task.label };
                    }
                })
            );

            // Collect first-page results
            for (const r of firstPageResults) {
                results.push(...r.posts);
                totalRawFetched += r.posts.length;
            }

            // ── Phase 1b: Second page ONLY for combos that had more (in parallel) ──
            const needsPage2 = firstPageResults.filter(r => r.after && r.posts.length >= 90);
            if (needsPage2.length > 0) {
                const secondPageResults = await Promise.all(
                    needsPage2.map(async (prev) => {
                        try {
                            const idx = firstPageTasks.findIndex(t => t.label === prev.label);
                            if (idx === -1) return [];
                            const baseUrl = firstPageTasks[idx].url;
                            const url = `${baseUrl}&after=${prev.after}`;
                            const response: Response = await fetch(url, { headers });
                            if (!response.ok) return [];
                            const data: any = await response.json();
                            const posts = (data.data?.children || []).map((item: any) => item.data).filter(Boolean);
                            console.log(`  📡 [P2] ${prev.label}: +${posts.length} posts`);
                            return posts;
                        } catch { return []; }
                    })
                );
                for (const posts of secondPageResults) {
                    results.push(...posts);
                    totalRawFetched += posts.length;
                }
            }

            console.log(`\n📊 [PHASE 1] Global search: ${totalRawFetched} raw posts`);

            // ── Phase 2: Domain-matched + LLM-suggested subreddit searches (in parallel) ──
            const domainSubs = getDomainSubreddits(searchKeyword);
            const llmSubs = expanded.subreddits || [];
            const qaSubsToSearch = ['askreddit', 'explainlikeimfive', 'NoStupidQuestions'];
            const allTargetSubs = [...new Set([...llmSubs, ...domainSubs, ...qaSubsToSearch])].slice(0, 8);

            if (allTargetSubs.length > 0) {
                console.log(`🎯 [PHASE 2] Subreddit searches: ${allTargetSubs.join(', ')}`);

                const subResults = await Promise.all(
                    allTargetSubs.map(async (sub) => {
                        try {
                            const url = `https://www.reddit.com/r/${sub}/search.json?q=${encodeURIComponent(searchKeyword)}&restrict_sr=on&sort=relevance&t=all&limit=100`;
                            const response: Response = await fetch(url, { headers });
                            if (!response.ok) return [];
                            const data: any = await response.json();
                            const posts = (data.data?.children || []).map((item: any) => item.data).filter(Boolean);
                            console.log(`  📡 [SUB] r/${sub}: ${posts.length} posts`);
                            return posts;
                        } catch { return []; }
                    })
                );

                for (const posts of subResults) {
                    results.push(...posts);
                    totalRawFetched += posts.length;
                }
                console.log(`📊 [PHASE 2] Total: ${totalRawFetched} raw posts`);
            }

        } else {
            // ── OAUTH Mode with Snoowrap (paginated) ──
            console.log(`\n📡 [SEARCH] Starting OAUTH fetch for "${keyword}" (limit: ${limit})`);

            const client = getSnoowrapClient();

            const searchConfigs = [
                { query: `"${keyword}"`, sort: 'relevance' as const, time: 'all' as const },
                { query: keyword, sort: 'relevance' as const, time: 'all' as const },
                { query: keyword, sort: 'top' as const, time: 'all' as const },
                { query: keyword, sort: 'new' as const, time: 'all' as const },
                { query: keyword, sort: 'hot' as const, time: 'all' as const },
                { query: keyword, sort: 'comments' as const, time: 'all' as const },
            ];

            for (const config of searchConfigs) {
                try {
                    const listing = await client.getSubreddit('all').search({
                        query: config.query,
                        sort: config.sort,
                        time: config.time,
                        limit: 100,
                    });

                    // Try to fetch more results from the listing
                    let allPosts = [...listing];
                    try {
                        const more = await (listing as any).fetchMore({ amount: 200, skipReplies: true });
                        allPosts = [...more];
                    } catch {
                        // fetchMore may not be available, use initial results
                    }

                    results.push(...allPosts);
                    totalRawFetched += allPosts.length;
                    console.log(`  📡 [OAUTH] ${config.sort}|${config.time}: ${allPosts.length} posts`);
                } catch (err) {
                    console.warn(`  ⚠️  [OAUTH] Error for ${config.sort}:`, (err as Error).message);
                }
            }

            console.log(`📊 [OAUTH] Total raw: ${totalRawFetched} posts`);
        }

        // ── Deduplicate by ID ──
        const uniqueResults = new Map();
        results.forEach(post => {
            if (post && post.id && !uniqueResults.has(post.id)) {
                uniqueResults.set(post.id, post);
            }
        });
        results = Array.from(uniqueResults.values());

        console.log(`🔢 [DEDUP] ${totalRawFetched} raw → ${results.length} unique`);

        // ── Semantic Scoring & Strict Filtering ──
        const baseThreshold = getRelevanceThreshold(keyword);
        console.log(`🔍 [RELEVANCE] Scoring ${results.length} unique candidates ...`);

        // Score ALL posts first (don't filter yet)
        const allScored: Array<RedditPost & { relevanceScore: number }> = [];

        for (const post of results) {
            const title = post.title || '';
            const body = post.selftext || post.self_text || '';
            const subreddit = post.subreddit?.display_name || post.subreddit || 'unknown';
            const score = post.score || post.ups || 0;
            const permalink = post.permalink || '';
            const fullUrl = permalink.startsWith('http') ? permalink : `https://reddit.com${permalink.startsWith('/') ? '' : '/'}${permalink}`;

            const breakdown = calculateRelevanceScore(title, body, subreddit, score, searchKeyword);

            allScored.push({
                id: post.id || post.name?.replace('t3_', '') || '',
                title,
                selftext: body,
                subreddit,
                score,
                url: fullUrl,
                created_utc: (post.created_utc || post.created || Date.now() / 1000) * 1000,
                link_flair_text: post.link_flair_text || null,
                permalink,
                relevanceScore: breakdown.final,
            });
        }

        // Sort by relevance score descending, then by engagement
        allScored.sort((a, b) => {
            const diff = b.relevanceScore - a.relevanceScore;
            if (Math.abs(diff) > 0.05) return diff;
            return b.score - a.score;
        });

        // ── Adaptive threshold: lower if too few results pass ──
        let threshold = baseThreshold;
        let scored = allScored.filter(p => p.relevanceScore >= threshold);

        // If too few pass, progressively lower threshold until we get results
        const minDesired = Math.min(5, allScored.length);
        while (scored.length < minDesired && threshold > 0.05) {
            threshold = Math.round((threshold / 2) * 100) / 100;
            scored = allScored.filter(p => p.relevanceScore >= threshold);
            console.log(`  🔄 [ADAPTIVE] Lowered threshold to ${threshold} → ${scored.length} posts`);
        }

        // If still nothing, just return all posts sorted by score (Reddit returned them for this query)
        if (scored.length === 0 && allScored.length > 0) {
            console.log(`  🔄 [FALLBACK] No posts passed any threshold, returning top ${Math.min(limit, allScored.length)} by relevance + engagement`);
            scored = allScored;
        }

        const sorted = scored.slice(0, limit);

        console.log(`🔍 [RELEVANCE] ${results.length} candidates → ${sorted.length} returned (threshold: ${threshold}, base: ${baseThreshold})`);
        console.log(`🎯 [FINAL] Returning ${sorted.length} posts (limit: ${limit})`);
        console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

        cache.set(cacheKey, sorted as RedditPost[]);
        return { posts: sorted as RedditPost[], fromCache: false };
    } catch (error: any) {
        console.error('Reddit search failed:', error);
        throw new Error(`Reddit search failed: ${error.message}`);
    }
}

/**
 * Filter posts to find meaningful questions (already pre-filtered by relevance).
 * Uses dynamic threshold based on keyword complexity.
 */
export function filterQuestions(posts: RedditPost[], keyword: string = ''): RedditPost[] {
    const threshold = keyword ? getRelevanceThreshold(keyword) : 0.30;
    return (posts as any[]).filter(post => (post.relevanceScore || 0) >= threshold);
}

export const redditService = {
    searchReddit,
    filterQuestions,
    calculateRelevanceScore,
};
