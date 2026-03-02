// ─────────────────────────────────────────────────────────────
// Strategic Intelligence Analysis
// Evaluates Reddit posts for business insight value
// ─────────────────────────────────────────────────────────────

import { RedditPost } from './redditService';
import { tokenize } from './nlp';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export interface StrategicScores {
    topicRelevance: number;      // 0-5
    insightDensity: number;       // 0-5
    painPointDepth: number;       // 0-5
    strategicValue: number;       // 0-5
    total: number;                // 0-20
}

export interface ScoredPost {
    title: string;
    subreddit: string;
    url: string;
    upvotes: number;
    body: string;
    scores: StrategicScores;
    whyItMatters: string;
}

export interface MetaIntelligence {
    emergingTrends: string[];
    repeatedPainPoints: string[];
    marketOpportunities: string[];
    competitiveGaps: string[];
    ecosystemSignals: string[];
}

export interface StrategicAnalysisResult {
    highValuePosts: ScoredPost[];
    metaIntelligence: MetaIntelligence;
}

// ─────────────────────────────────────────────────────────────
// Strict Filtering Rules
// ─────────────────────────────────────────────────────────────

const NOISE_PATTERNS = {
    giveaway: ['giveaway', 'win', 'contest', 'enter to win', 'free access', 'giving away'],
    listDump: [/\d+\s*(best|top|free|ai|saas|tools?|resources?|apps?)/i, /top\s+\d+/i, /best\s+\d+/i],
    aiCollection: ['chatgpt alternatives', 'ai tools', 'ai tool list', 'best ai', 'free ai tools'],
    selfPromo: [
        'check out my', 'i built', 'my startup', 'my app', 'i made', 'i created',
        'my project', 'my product', 'just launched', 'we launched'
    ],
    engagementBait: ['upvote if', 'agree or disagree', 'thoughts?', 'change my mind', 'hot take'],
    trendSpec: ['will x replace', 'is x dead', 'is x worth it', 'will ai replace', 'is saas dying']
};

/**
 * Strict filtering to remove noise posts.
 * Returns true if post should be DISCARDED.
 */
export function shouldDiscardPost(post: RedditPost): boolean {
    const title = post.title.toLowerCase();
    const body = (post.selftext || '').toLowerCase();
    const combined = `${title} ${body}`;

    // Check giveaways
    if (NOISE_PATTERNS.giveaway.some(p => combined.includes(p))) {
        return true;
    }

    // Check list dumps (title patterns)
    if (NOISE_PATTERNS.listDump.some(p => p instanceof RegExp ? p.test(title) : title.includes(p))) {
        // Exception: if body is substantial (>500 chars) and has discussion, keep it
        if (body.length < 500) return true;
    }

    // Check AI collections
    if (NOISE_PATTERNS.aiCollection.some(p => title.includes(p))) {
        return true;
    }

    // Check self-promotion (without discussion)
    const hasSelfPromo = NOISE_PATTERNS.selfPromo.some(p => combined.includes(p));
    if (hasSelfPromo) {
        // Exception: if body >300 chars and discusses learnings/experiences, keep it
        const hasLearnings = /learn(ed|ing)|lesson|experience|mistake|challenge|found that|realized/i.test(body);
        if (body.length < 300 || !hasLearnings) {
            return true;
        }
    }

    // Check engagement bait
    if (NOISE_PATTERNS.engagementBait.some(p => title.includes(p))) {
        return true;
    }

    // Check trend speculation
    if (NOISE_PATTERNS.trendSpec.some(p => combined.includes(p))) {
        // Exception: if body has evidence/data, keep it
        const hasEvidence = /data|study|research|analysis|found|survey|report/i.test(body);
        if (!hasEvidence) return true;
    }

    return false;
}

// ─────────────────────────────────────────────────────────────
// 4-Dimension Scoring Engine
// ─────────────────────────────────────────────────────────────

/**
 * Score: Topic Relevance (0-5)
 * Measures how well the post aligns with the search query.
 */
function scoreTopicRelevance(post: RedditPost, query: string): number {
    const queryTokens = tokenize(query);
    const titleTokens = tokenize(post.title);
    const bodyTokens = tokenize(post.selftext || '');

    // Token overlap with title (more important)
    const titleOverlap = queryTokens.filter(qt => titleTokens.includes(qt)).length;
    const titleScore = Math.min((titleOverlap / queryTokens.length) * 4, 3); // max 3 from title

    // Token overlap with body
    const bodyOverlap = queryTokens.filter(qt => bodyTokens.includes(qt)).length;
    const bodyScore = Math.min((bodyOverlap / queryTokens.length) * 2, 2); // max 2 from body

    return Math.min(Math.round((titleScore + bodyScore) * 10) / 10, 5);
}

/**
 * Score: Insight Density (0-5)
 * Detects real experiences, data, metrics, lessons.
 */
function scoreInsightDensity(post: RedditPost): number {
    const body = post.selftext || '';
    let score = 0;

    // Experience markers
    const experienceMarkers = [
        /we (tried|tested|built|launched|spent|learned|found|discovered)/i,
        /I (tried|tested|built|launched|spent|learned|found|discovered)/i,
        /after \d+ (months|years|weeks)/i,
        /\$\d+[k,m]?/i,  // Money amounts
        /\d+%/,          // Percentages
        /\d+ (users|customers|clients|signups)/i,
    ];

    const matches = experienceMarkers.filter(pattern => pattern.test(body)).length;
    score += Math.min(matches * 0.8, 3); // max 3 points

    // Structured lessons ("here's what we learned", "key takeaways")
    if (/lesson|takeaway|learned that|realized|mistake|what (worked|didn't work)/i.test(body)) {
        score += 1;
    }

    // Data/metrics density (multiple numbers in body)
    const numberMatches = body.match(/\d+/g);
    if (numberMatches && numberMatches.length >= 5) {
        score += 1;
    }

    return Math.min(Math.round(score * 10) / 10, 5);
}

/**
 * Score: Pain-Point Depth (0-5)
 * Detects real problems, challenges, complaints.
 */
function scorePainPointDepth(post: RedditPost): number {
    const combined = `${post.title} ${post.selftext || ''}`.toLowerCase();
    let score = 0;

    // Strong pain indicators
    const strongPain = [
        'struggle', 'struggling', 'stuck', 'frustrated', 'frustration',
        'challenge', 'difficult', 'impossible', "can't", "couldn't",
        'problem', 'issue', 'pain point', 'broken', 'failing'
    ];
    const strongMatches = strongPain.filter(p => combined.includes(p)).length;
    score += Math.min(strongMatches * 0.7, 3);

    // Operational challenges
    const operationalPain = [
        'churn', 'retention', 'acquisition cost', 'burn rate', 'runway',
        'scaling', 'compliance', 'regulation', 'legal', 'tax'
    ];
    const opMatches = operationalPain.filter(p => combined.includes(p)).length;
    score += Math.min(opMatches * 0.8, 2);

    // Question marks (often indicate problems)
    const questionMarks = (combined.match(/\?/g) || []).length;
    if (questionMarks >= 2) score += 0.5;

    // Complaint keywords
    if (/hate|terrible|awful|worst|doesn't work|poorly designed/i.test(combined)) {
        score += 0.8;
    }

    return Math.min(Math.round(score * 10) / 10, 5);
}

/**
 * Score: Strategic Value (0-5)
 * Detects market gaps, opportunities, competitive insights, business signals.
 */
function scoreStrategicValue(post: RedditPost): number {
    const combined = `${post.title} ${post.selftext || ''}`.toLowerCase();
    let score = 0;

    // Market gap indicators
    const gapIndicators = [
        'no good solution', 'nothing exists', 'gap in the market', 'unmet need',
        'no one is solving', 'wish there was', "doesn't exist", 'missing'
    ];
    if (gapIndicators.some(p => combined.includes(p))) {
        score += 2;
    }

    // Business signals
    const businessSignals = [
        'revenue', 'mrr', 'arr', 'funding', 'raised', 'valuation',
        'investors', 'vc', 'acquisition', 'exit', 'profitable'
    ];
    const bizMatches = businessSignals.filter(p => combined.includes(p)).length;
    score += Math.min(bizMatches * 0.6, 2);

    // Competitive insights
    const compIndicators = [
        'competitor', 'alternative', 'vs', 'compared to', 'better than',
        'advantage', 'moat', 'differentiation'
    ];
    if (compIndicators.some(p => combined.includes(p))) {
        score += 1;
    }

    // Ecosystem signals
    const ecosystemSignals = [
        'regulation', 'compliance', 'gdpr', 'privacy', 'legal',
        'market saturation', 'oversaturated', 'commoditized'
    ];
    if (ecosystemSignals.some(p => combined.includes(p))) {
        score += 1;
    }

    return Math.min(Math.round(score * 10) / 10, 5);
}

/**
 * Calculate all 4 dimension scores for a post.
 */
export function calculateStrategicScores(post: RedditPost, query: string): StrategicScores {
    const topicRelevance = scoreTopicRelevance(post, query);
    const insightDensity = scoreInsightDensity(post);
    const painPointDepth = scorePainPointDepth(post);
    const strategicValue = scoreStrategicValue(post);

    const total = topicRelevance + insightDensity + painPointDepth + strategicValue;

    return {
        topicRelevance: Math.round(topicRelevance * 10) / 10,
        insightDensity: Math.round(insightDensity * 10) / 10,
        painPointDepth: Math.round(painPointDepth * 10) / 10,
        strategicValue: Math.round(strategicValue * 10) / 10,
        total: Math.round(total * 10) / 10,
    };
}

/**
 * Generate "why it matters" explanation for a scored post.
 */
function generateWhyItMatters(post: RedditPost, scores: StrategicScores): string {
    const reasons: string[] = [];

    if (scores.insightDensity >= 3) {
        reasons.push('Contains real-world experience and data');
    }
    if (scores.painPointDepth >= 3) {
        reasons.push('Reveals operational challenges');
    }
    if (scores.strategicValue >= 3) {
        reasons.push('Highlights market opportunities or competitive insights');
    }
    if (post.score >= 100) {
        reasons.push('High community engagement');
    }

    return reasons.length > 0 ? reasons.join('. ') + '.' : 'Relevant discussion with business insights.';
}

// ─────────────────────────────────────────────────────────────
// Meta-Intelligence Extraction
// ─────────────────────────────────────────────────────────────

/**
 * Extract meta-intelligence from high-scoring posts.
 * Looks for cross-post patterns.
 */
export function extractMetaIntelligence(posts: ScoredPost[]): MetaIntelligence {
    const emergingTrends: string[] = [];
    const repeatedPainPoints: string[] = [];
    const marketOpportunities: string[] = [];
    const competitiveGaps: string[] = [];
    const ecosystemSignals: string[] = [];

    // Combine all text for pattern analysis
    const allText = posts.map(p => `${p.title} ${p.body}`.toLowerCase()).join(' ');

    // Trend detection (frequently mentioned topics)
    const trendKeywords = {
        'AI automation': /\b(ai|automation|llm|gpt|chatgpt)\b/gi,
        'No-code/Low-code': /\b(no-code|low-code|nocode|builders?)\b/gi,
        'Developer tools': /\b(devtools?|developer\s+tools?|dx)\b/gi,
        'API-first': /\b(api-first|api\s+platform|headless)\b/gi,
        'Micro-SaaS': /\b(micro-saas|microsaas|indie\s+hacker)\b/gi,
    };

    for (const [trend, pattern] of Object.entries(trendKeywords)) {
        const matches = allText.match(pattern);
        if (matches && matches.length >= 3) {
            emergingTrends.push(`${trend} (mentioned in ${matches.length} posts)`);
        }
    }

    // Pain point aggregation
    const painPatterns = {
        'Customer retention challenges': /\b(churn|retention|sticky)\b/gi,
        'Pricing complexity': /\b(pricing|monetization|too\s+expensive)\b/gi,
        'Scalability issues': /\b(scaling|scale|performance|load)\b/gi,
        'Compliance burden': /\b(compliance|gdpr|regulation|legal)\b/gi,
        'Integration difficulties': /\b(integrat(e|ion)|connect|sync)\b/gi,
    };

    for (const [pain, pattern] of Object.entries(painPatterns)) {
        const matches = allText.match(pattern);
        if (matches && matches.length >= 2) {
            repeatedPainPoints.push(`${pain} (${matches.length} mentions)`);
        }
    }

    // Market opportunity detection (gap indicators)
    const gapPosts = posts.filter(p => {
        const text = `${p.title} ${p.body}`.toLowerCase();
        return /no good|nothing exists|gap in|unmet need|wish there was|missing/i.test(text);
    });

    if (gapPosts.length > 0) {
        marketOpportunities.push(`${gapPosts.length} posts mention unmet needs or market gaps`);
    }

    // Competitive gap analysis
    const compPosts = posts.filter(p => {
        const text = `${p.title} ${p.body}`.toLowerCase();
        return /competitor|alternative|better than|advantage|moat/i.test(text);
    });

    if (compPosts.length > 0) {
        competitiveGaps.push(`${compPosts.length} posts discuss competitive positioning`);
    }

    // Ecosystem signals
    const fundingMentions = (allText.match(/\b(funding|raised|series|investors?|vc)\b/gi) || []).length;
    if (fundingMentions >= 2) {
        ecosystemSignals.push(`Funding activity discussed (${fundingMentions} mentions)`);
    }

    const saturationMentions = (allText.match(/\b(saturated|oversaturated|commoditized|crowded)\b/gi) || []).length;
    if (saturationMentions >= 2) {
        ecosystemSignals.push(`Market saturation concerns (${saturationMentions} mentions)`);
    }

    return {
        emergingTrends,
        repeatedPainPoints,
        marketOpportunities,
        competitiveGaps,
        ecosystemSignals,
    };
}

// ─────────────────────────────────────────────────────────────
// Main Analysis Function
// ─────────────────────────────────────────────────────────────

/**
 * Analyze posts for strategic intelligence.
 * Returns high-value posts (score >= 12) + meta-intelligence.
 */
export function analyzeStrategicIntelligence(
    posts: RedditPost[],
    query: string,
    minScore: number = 12
): StrategicAnalysisResult {
    // Step 1: Strict filtering
    const filtered = posts.filter(post => !shouldDiscardPost(post));

    console.log(`\n🎯 [STRATEGIC ANALYSIS] Filtered ${posts.length} → ${filtered.length} posts (removed ${posts.length - filtered.length} noise)`);

    // Step 2: Score each post
    const scored: ScoredPost[] = [];

    for (const post of filtered) {
        const scores = calculateStrategicScores(post, query);

        if (scores.total >= minScore) {
            scored.push({
                title: post.title,
                subreddit: post.subreddit,
                url: post.url,
                upvotes: post.score,
                body: post.selftext,
                scores,
                whyItMatters: generateWhyItMatters(post, scores),
            });
        }
    }

    // Step 3: Rank by total score
    scored.sort((a, b) => b.scores.total - a.scores.total);

    console.log(`📊 [STRATEGIC ANALYSIS] ${scored.length} high-value posts (score >= ${minScore})`);

    // Step 4: Extract meta-intelligence
    const metaIntelligence = extractMetaIntelligence(scored);

    return {
        highValuePosts: scored,
        metaIntelligence,
    };
}

export const strategicAnalysis = {
    analyzeStrategicIntelligence,
    calculateStrategicScores,
    shouldDiscardPost,
    extractMetaIntelligence,
};
