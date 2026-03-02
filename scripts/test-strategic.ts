/**
 * Strategic Analysis Test Script
 * Demonstrates the strategic intelligence filtering and scoring.
 * Run: npx tsx scripts/test-strategic.ts
 */

import { strategicAnalysis } from '../lib/services/strategicAnalysis';
import { RedditPost } from '../lib/services/redditService';

// Sample posts for testing
const samplePosts: RedditPost[] = [
    // HIGH-VALUE POST 1
    {
        id: '1',
        title: "We spent $50k validating our SaaS idea before launch — here's what we learned",
        selftext: "After 6 months and $50k spent on validation, we learned some hard lessons about market fit. Key mistakes: 1) Built features no one asked for, 2) Didn't talk to enough customers (only 10), 3) Pricing was too complex. Our churn rate was 40% in month 1. Here's what actually worked: switching to usage-based pricing, focusing on 1 core pain point (integration difficulty), and spending 80% of time on customer calls.",
        subreddit: 'startups',
        score: 450,
        url: 'https://reddit.com/r/startups/example1',
        created_utc: Date.now(),
        link_flair_text: 'Discussion',
        permalink: '/r/startups/example1',
    },
    // HIGH-VALUE POST 2
    {
        id: '2',
        title: 'The compliance burden is killing small SaaS companies',
        selftext: "We're a 5-person team building a B2B SaaS tool. Compliance (GDPR, SOC 2, HIPAA) is eating 30% of our budget and delaying product launches by 3-4 months. There's a huge market gap for affordable compliance tools for small teams. Current solutions are $50k/year minimum. We're stuck with manual processes and expensive consultants.",
        subreddit: 'indiehackers',
        score: 320,
        url: 'https://reddit.com/r/indiehackers/example2',
        created_utc: Date.now(),
        link_flair_text: null,
        permalink: '/r/indiehackers/example2',
    },
    // NOISE POST — List dump
    {
        id: '3',
        title: '50+ Best AI Tools for Entrepreneurs in 2024',
        selftext: "Here's my list: ChatGPT, Claude, Midjourney, Notion AI, Jasper, Copy.ai, Gamma, Tome...",
        subreddit: 'entrepreneur',
        score: 1200,
        url: 'https://reddit.com/r/entrepreneur/example3',
        created_utc: Date.now(),
        link_flair_text: 'Resources',
        permalink: '/r/entrepreneur/example3',
    },
    // NOISE POST — Giveaway
    {
        id: '4',
        title: 'GIVEAWAY: Free lifetime access to my course on SaaS marketing',
        selftext: 'Giving away 10 free lifetime licenses. Just upvote and comment!',
        subreddit: 'marketing',
        score: 800,
        url: 'https://reddit.com/r/marketing/example4',
        created_utc: Date.now(),
        link_flair_text: 'Giveaway',
        permalink: '/r/marketing/example4',
    },
    // MEDIUM-VALUE POST
    {
        id: '5',
        title: 'How do you handle customer churn in SaaS?',
        selftext: 'Our product has been live for 2 months and churn is around 15%. Struggling to understand why users leave. We send exit surveys but response rate is low. Any recommendations?',
        subreddit: 'saas',
        score: 120,
        url: 'https://reddit.com/r/saas/example5',
        created_utc: Date.now(),
        link_flair_text: 'Question',
        permalink: '/r/saas/example5',
    },
    // NOISE POST — Self-promotion without insight
    {
        id: '6',
        title: 'I built a tool to automate your social media! Check it out!',
        selftext: 'Just launched my new SaaS product. Check it out at myawesometool.com!',
        subreddit: 'entrepreneur',
        score: 50,
        url: 'https://reddit.com/r/entrepreneur/example6',
        created_utc: Date.now(),
        link_flair_text: 'Promotion',
        permalink: '/r/entrepreneur/example6',
    },
    // HIGH-VALUE POST 3
    {
        id: '7',
        title: 'Series A failure post-mortem: What killed our startup',
        selftext: 'We raised $3M Series A in 2022, hit $500k ARR, then burned through cash in 12 months. Mistakes: 1) Hiring too fast (15 people when we needed 5), 2) Building enterprise features for SMB customers, 3) Ignoring unit economics (CAC was $8k, LTV was $5k). The market opportunity was real, but we executed poorly. Regulatory changes in our industry (new data privacy laws) also hurt.',
        subreddit: 'startups',
        score: 890,
        url: 'https://reddit.com/r/startups/example7',
        created_utc: Date.now(),
        link_flair_text: 'Failure',
        permalink: '/r/startups/example7',
    },
];

console.log('==========================================================');
console.log('  STRATEGIC ANALYSIS TEST');
console.log('==========================================================\n');

const query = 'SaaS startup challenges and opportunities';

const result = strategicAnalysis.analyzeStrategicIntelligence(samplePosts, query, 12);

console.log('\nHIGH-VALUE POSTS:');
console.log('----------------------------------------------------------');
for (const post of result.highValuePosts) {
    console.log(`\n[${post.scores.total.toFixed(1)}] ${post.title}`);
    console.log(`   Subreddit: r/${post.subreddit} | Upvotes: ${post.upvotes}`);
    console.log(`   Scores: R:${post.scores.topicRelevance} I:${post.scores.insightDensity} P:${post.scores.painPointDepth} S:${post.scores.strategicValue}`);
    console.log(`   Why: ${post.whyItMatters}`);
}

console.log('\n\nMETA-INTELLIGENCE:');
console.log('==========================================================');

if (result.metaIntelligence.emergingTrends.length > 0) {
    console.log('\nEmerging Trends:');
    result.metaIntelligence.emergingTrends.forEach(t => console.log(`  - ${t}`));
}

if (result.metaIntelligence.repeatedPainPoints.length > 0) {
    console.log('\nRepeated Pain Points:');
    result.metaIntelligence.repeatedPainPoints.forEach(p => console.log(`  - ${p}`));
}

if (result.metaIntelligence.marketOpportunities.length > 0) {
    console.log('\nMarket Opportunities:');
    result.metaIntelligence.marketOpportunities.forEach(o => console.log(`  - ${o}`));
}

if (result.metaIntelligence.competitiveGaps.length > 0) {
    console.log('\nCompetitive Gaps:');
    result.metaIntelligence.competitiveGaps.forEach(g => console.log(`  - ${g}`));
}

if (result.metaIntelligence.ecosystemSignals.length > 0) {
    console.log('\nEcosystem Signals:');
    result.metaIntelligence.ecosystemSignals.forEach(s => console.log(`  - ${s}`));
}

console.log('\n==========================================================');
console.log(`SUMMARY: ${result.highValuePosts.length} high-value posts from ${samplePosts.length} total`);
console.log('==========================================================\n');
