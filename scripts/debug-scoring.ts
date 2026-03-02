// Quick scoring debug test
import { calculateStrategicScores } from '../lib/services/strategicAnalysis';

const testPost = {
    id: '1',
    title: "We spent $50k validating our SaaS idea before launch — here's what we learned",
    selftext: "After 6 months and $50k spent on validation, we learned some hard lessons about market fit. Key mistakes: 1) Built features no one asked for, 2) Didn't talk to enough customers (only 10), 3) Pricing was too complex. Our churn rate was 40% in month 1. Here's what actually worked: switching to usage-based pricing, focusing on 1 core pain point (integration difficulty), and spending 80% of time on customer calls.",
    subreddit: 'startups',
    score: 450,
    url: 'https://reddit.com/r/startups/example1',
    created_utc: Date.now(),
    link_flair_text: 'Discussion',
    permalink: '/r/startups/example1',
} as any;

const query = 'SaaS startup challenges and opportunities';

console.log('Testing strategic scoring...\n');
console.log('Query:', query);
console.log('Title:', testPost.title);
console.log('\nScores:');

const scores = calculateStrategicScores(testPost, query);

console.log('Topic Relevance:', scores.topicRelevance, '/ 5');
console.log('Insight Density:', scores.insightDensity, '/ 5');
console.log('Pain-Point Depth:', scores.painPointDepth, '/ 5');
console.log('Strategic Value:', scores.strategicValue, '/ 5');
console.log('\nTOTAL:', scores.total, '/ 20');
console.log('Threshold: 12');
console.log('Pass:', scores.total >= 12 ? 'YES' : 'NO');
