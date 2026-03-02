import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import Topic from '@/lib/db/models/Topic';

/**
 * GET /api/reddit/suggest?q=keyword
 * Returns topic suggestions from history and Reddit as you type
 */
export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const query = searchParams.get('q');

        if (!query || query.trim().length < 2) {
            return NextResponse.json({ suggestions: [] });
        }

        const keyword = query.trim().toLowerCase();
        await connectDB();

        // 1. Historical High-Signal Topics (Prefix + Broad)
        const historicalTopics = await Topic.find({
            keyword: { $regex: keyword, $options: 'i' }
        })
            .sort({ searchCount: -1 })
            .limit(5)
            .select('keyword');

        const historySuggestions = historicalTopics.map(t => ({
            text: t.keyword,
            type: 'history' as const,
            score: t.keyword.toLowerCase().startsWith(keyword) ? 100 : 70
        }));

        // 2. Semantic Community Search (Full Reddit Subreddit Search)
        let communitySuggestions: any[] = [];
        try {
            const userAgent = process.env.REDDIT_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

            // Using subreddits/search for intent-based discovery
            const redditResponse = await fetch(
                `https://www.reddit.com/subreddits/search.json?q=${encodeURIComponent(keyword)}&limit=15&include_over_18=false`,
                { headers: { 'User-Agent': userAgent, 'Accept': 'application/json' } }
            );

            if (redditResponse.ok) {
                const data = await redditResponse.json();
                const subreddits = data.data?.children || [];

                communitySuggestions = subreddits.map((sub: any) => {
                    const s = sub.data;
                    let score = 50; // Base score

                    // Boost based on semantic match in title or description
                    const title = (s.title || '').toLowerCase();
                    const desc = (s.public_description || '').toLowerCase();

                    if (s.display_name.toLowerCase().includes(keyword.replace(/\s+/g, ''))) score += 30;
                    if (title.includes(keyword)) score += 20;
                    if (desc.includes(keyword)) score += 10;

                    // Subscriber boost (scale log)
                    if (s.subscribers > 0) score += Math.min(Math.log10(s.subscribers) * 2, 10);

                    return {
                        text: s.display_name,
                        type: 'community' as const,
                        score
                    };
                });
            }
        } catch (e) {
            console.error('Reddit suggestion fetch failed:', e);
        }

        // 3. Merged Intelligence
        const all = [...historySuggestions, ...communitySuggestions]
            .sort((a, b) => b.score - a.score);

        const merged: any[] = [];
        const seen = new Set();

        for (const s of all) {
            const lower = s.text.toLowerCase();
            if (!seen.has(lower)) {
                merged.push({ text: s.text, type: s.type });
                seen.add(lower);
            }
            if (merged.length >= 3) break;
        }

        return NextResponse.json({ suggestions: merged });
    } catch (error: any) {
        console.error('Error in /api/reddit/suggest:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
