import { GoogleGenerativeAI } from '@google/generative-ai';

// ─────────────────────────────────────────────────────────────
// Gemini-Powered Query Expander
// ─────────────────────────────────────────────────────────────

export interface ExpandedQuery {
    /** Corrected/cleaned version of the original keyword */
    corrected: string;
    /** Multiple search queries optimized for Reddit */
    queries: string[];
    /** Suggested subreddits to search */
    subreddits: string[];
}

const SYSTEM_PROMPT = `You are a Reddit search query optimizer. Given a user's search topic, you must:

1. FIX any spelling/grammar mistakes (e.g. "collages" → "colleges")
2. UNDERSTAND the true intent behind the query
3. GENERATE 4-6 diverse search queries optimized for Reddit's search engine
4. SUGGEST 3-5 relevant subreddit names (without r/ prefix)

Rules for generating queries:
- Include the corrected version of the original query
- Include expanded/descriptive versions (e.g. expand abbreviations)
- Include queries with alternative phrasings people might use on Reddit
- Keep queries natural — how real Reddit users would write posts
- If the topic is region-specific (e.g. Indian universities), include region context

Respond ONLY with valid JSON in this exact format, no markdown:
{
  "corrected": "corrected version of the query",
  "queries": ["query1", "query2", "query3", "query4"],
  "subreddits": ["sub1", "sub2", "sub3"]
}`;

let geminiClient: GoogleGenerativeAI | null = null;

function getGeminiClient(): GoogleGenerativeAI | null {
    if (geminiClient) return geminiClient;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    geminiClient = new GoogleGenerativeAI(apiKey);
    return geminiClient;
}

/**
 * Use Gemini to expand a search query into optimized Reddit search terms.
 * Falls back gracefully to the original keyword if no API key or on error.
 */
export async function expandQuery(keyword: string): Promise<ExpandedQuery> {
    const fallback: ExpandedQuery = {
        corrected: keyword,
        queries: [`"${keyword}"`, keyword],
        subreddits: [],
    };

    const client = getGeminiClient();
    if (!client) {
        console.log('🤖 [LLM] No GEMINI_API_KEY set — using original query');
        return fallback;
    }

    try {
        console.log(`🤖 [LLM] Expanding query: "${keyword}" ...`);

        const model = client.getGenerativeModel({ model: 'gemini-2.0-flash' });

        const result = await model.generateContent({
            contents: [{
                role: 'user',
                parts: [{ text: `Expand this Reddit search topic: "${keyword}"` }],
            }],
            systemInstruction: { role: 'model', parts: [{ text: SYSTEM_PROMPT }] },
            generationConfig: {
                temperature: 0.3,
                maxOutputTokens: 500,
            },
        });

        const text = result.response.text().trim();

        // Parse JSON — handle possible markdown code fences
        const jsonStr = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const parsed = JSON.parse(jsonStr);

        const expanded: ExpandedQuery = {
            corrected: parsed.corrected || keyword,
            queries: Array.isArray(parsed.queries) ? parsed.queries.slice(0, 6) : [keyword],
            subreddits: Array.isArray(parsed.subreddits) ? parsed.subreddits.slice(0, 5) : [],
        };

        // Always include exact phrase of corrected query
        if (!expanded.queries.some(q => q.includes(`"${expanded.corrected}"`))) {
            expanded.queries.unshift(`"${expanded.corrected}"`);
        }

        console.log(`🤖 [LLM] Corrected: "${expanded.corrected}"`);
        console.log(`🤖 [LLM] Queries: ${expanded.queries.join(' | ')}`);
        console.log(`🤖 [LLM] Subreddits: ${expanded.subreddits.join(', ') || 'none'}`);

        return expanded;
    } catch (error: any) {
        console.warn(`🤖 [LLM] Query expansion failed: ${error.message} — falling back to original`);
        return fallback;
    }
}
