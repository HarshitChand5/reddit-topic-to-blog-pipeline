/**
 * Relevance Scoring Verification Script
 * Tests calculateRelevanceScore against curated multi-word query/post pairs.
 * Run: npx tsx scripts/test-relevance.ts
 */

import { calculateRelevanceScore, getRelevanceThreshold } from '../lib/services/redditService';

// ─────────────────────────────────────────────────────────────
// Test Cases
// ─────────────────────────────────────────────────────────────

interface TestCase {
    keyword: string;
    title: string;
    body: string;
    subreddit: string;
    postScore: number;
    expectedRelevant: boolean;
    description: string;
}

const testCases: TestCase[] = [
    // ===== TRUE POSITIVES =====
    {
        keyword: "best programming language for beginners",
        title: "What is the best programming language to learn for beginners?",
        body: "I'm new to coding and want to start with the best language. I've heard Python is good for beginners but JavaScript might be more useful.",
        subreddit: "learnprogramming",
        postScore: 1500,
        expectedRelevant: true,
        description: "Exact phrase match in title"
    },
    {
        keyword: "best programming language for beginners",
        title: "Starting out with programming - which language to pick?",
        body: "As a total beginner, I'm trying to figure out the best programming language to learn first.",
        subreddit: "learnprogramming",
        postScore: 450,
        expectedRelevant: true,
        description: "Phrase in body, related title"
    },
    {
        keyword: "how to learn machine learning",
        title: "Roadmap for learning machine learning in 2024",
        body: "I want to learn ML from scratch. What courses, books, and projects would you recommend?",
        subreddit: "machinelearning",
        postScore: 2000,
        expectedRelevant: true,
        description: "ML synonym + domain sub"
    },
    {
        keyword: "how to learn machine learning",
        title: "Best resources to study ML and deep learning?",
        body: "Looking for recommendations on courses for getting into machine learning.",
        subreddit: "datascience",
        postScore: 800,
        expectedRelevant: true,
        description: "ML abbreviation match"
    },
    {
        keyword: "ergonomic keyboard recommendations",
        title: "What ergonomic keyboard do you use for programming?",
        body: "I've been getting wrist pain. Looking for a good split or ergonomic keyboard.",
        subreddit: "MechanicalKeyboards",
        postScore: 600,
        expectedRelevant: true,
        description: "Strong title match"
    },
    {
        keyword: "ergonomic keyboard recommendations",
        title: "My experience with the Kinesis Advantage360 - 6 month review",
        body: "I switched to this ergonomic keyboard after years of RSI. Here are my recommendations for ergo keyboards.",
        subreddit: "ergonomics",
        postScore: 300,
        expectedRelevant: true,
        description: "Keywords in title+body"
    },
    {
        keyword: "best laptop for data science",
        title: "Which laptop should I buy for data science and ML work?",
        body: "Need a laptop with good GPU and RAM for training models.",
        subreddit: "datascience",
        postScore: 1200,
        expectedRelevant: true,
        description: "Multi-word phrase in title"
    },
    {
        keyword: "remote work tips for developers",
        title: "Tips for working remotely as a software developer",
        body: "I just started working from home and struggle with productivity.",
        subreddit: "cscareerquestions",
        postScore: 900,
        expectedRelevant: true,
        description: "Reordered phrase + synonym"
    },
    {
        keyword: "python web development framework",
        title: "Django vs Flask vs FastAPI - which Python framework to use?",
        body: "I'm building a web application in Python and trying to decide between frameworks.",
        subreddit: "python",
        postScore: 2500,
        expectedRelevant: true,
        description: "All tokens present + domain sub"
    },
    {
        keyword: "budget gaming pc build",
        title: "My $500 gaming PC build guide - best value parts 2024",
        body: "Here's a budget-friendly gaming PC build that can run most games at 1080p.",
        subreddit: "buildapc",
        postScore: 3000,
        expectedRelevant: true,
        description: "Strong topical match"
    },
    {
        keyword: "how to start freelancing as developer",
        title: "Going freelance as a web developer - my journey and advice",
        body: "After 5 years as a full-time developer, I went freelance. Here's how I started.",
        subreddit: "freelance",
        postScore: 700,
        expectedRelevant: true,
        description: "Synonym expansion"
    },
    {
        keyword: "healthy meal prep ideas",
        title: "Weekly meal prep for beginners - healthy and easy recipes",
        body: "I've been meal prepping for a year now. Here are my go-to healthy recipes.",
        subreddit: "MealPrepSunday",
        postScore: 4000,
        expectedRelevant: true,
        description: "All terms match"
    },

    // ===== TRUE NEGATIVES =====
    {
        keyword: "best programming language for beginners",
        title: "Just adopted my first puppy! Tips?",
        body: "We got a golden retriever puppy yesterday.",
        subreddit: "dogs",
        postScore: 5000,
        expectedRelevant: false,
        description: "Completely unrelated"
    },
    {
        keyword: "how to learn machine learning",
        title: "How to learn guitar in 30 days",
        body: "I want to learn acoustic guitar quickly.",
        subreddit: "guitar",
        postScore: 1500,
        expectedRelevant: false,
        description: "'learn' matches, wrong domain"
    },
    {
        keyword: "ergonomic keyboard recommendations",
        title: "Best mechanical keyboard for gaming - tactile vs linear",
        body: "Looking for a gaming keyboard. Not interested in ergonomics.",
        subreddit: "MechanicalKeyboards",
        postScore: 800,
        expectedRelevant: false,
        description: "'keyboard' matches, not ergonomic"
    },
    {
        keyword: "best laptop for data science",
        title: "How I organize my desk setup for productivity",
        body: "Here's my home office desk setup. I use a monitor arm.",
        subreddit: "battlestations",
        postScore: 2000,
        expectedRelevant: false,
        description: "Tangentially related"
    },
    {
        keyword: "remote work tips for developers",
        title: "I'm a plumber and just started my own business",
        body: "Any tips for contractors starting out?",
        subreddit: "smallbusiness",
        postScore: 300,
        expectedRelevant: false,
        description: "Wrong profession"
    },
    {
        keyword: "python web development framework",
        title: "Found a python snake in my backyard!",
        body: "Saw this beautiful ball python just chilling by the fence.",
        subreddit: "snakes",
        postScore: 1200,
        expectedRelevant: false,
        description: "'python' = actual snake"
    },
    {
        keyword: "budget gaming pc build",
        title: "Review: The new building code changes for 2024",
        body: "The city just updated building codes for residential construction.",
        subreddit: "construction",
        postScore: 400,
        expectedRelevant: false,
        description: "'build' = construction"
    },
    {
        keyword: "healthy meal prep ideas",
        title: "How to prepare for a job interview in tech",
        body: "I have an interview next week at Google.",
        subreddit: "cscareerquestions",
        postScore: 1800,
        expectedRelevant: false,
        description: "'prep' = interview prep"
    },
];

// ─────────────────────────────────────────────────────────────
// Test Runner
// ─────────────────────────────────────────────────────────────

function runTests() {
    console.log('==========================================================');
    console.log('  RELEVANCE SCORING - MULTI-WORD QUERY ACCURACY TEST');
    console.log('==========================================================\n');

    let passed = 0;
    let failed = 0;
    const failures: string[] = [];

    for (let i = 0; i < testCases.length; i++) {
        const tc = testCases[i];
        const threshold = getRelevanceThreshold(tc.keyword);
        const result = calculateRelevanceScore(
            tc.title,
            tc.body,
            tc.subreddit,
            tc.postScore,
            tc.keyword
        );

        const isRelevant = result.final >= threshold;
        const correct = isRelevant === tc.expectedRelevant;

        const icon = correct ? '[PASS]' : '[FAIL]';
        const expected = tc.expectedRelevant ? 'RELEVANT' : 'NOT_RELEVANT';
        const actual = isRelevant ? 'RELEVANT' : 'NOT_RELEVANT';

        console.log(`${icon} Test ${i + 1}: ${tc.description}`);
        console.log(`   Keyword: "${tc.keyword}"`);
        console.log(`   Score: ${result.final.toFixed(3)} (thr: ${threshold}) | T:${result.title} B:${result.body} S:${result.subreddit} E:${result.engagement} P:${result.phraseCov}`);
        console.log(`   Expected: ${expected} | Got: ${actual}${correct ? '' : ' <-- MISMATCH'}`);
        console.log('');

        if (correct) {
            passed++;
        } else {
            failed++;
            failures.push(`  ${i + 1}. ${tc.description}: score=${result.final.toFixed(3)} thr=${threshold} expected=${expected}`);
        }
    }

    const total = testCases.length;
    const accuracy = ((passed / total) * 100).toFixed(1);

    console.log('==========================================================');
    console.log(`  RESULTS: ${passed}/${total} passed (${accuracy}%)`);
    console.log(`  Target:  >=80%`);
    console.log(`  Status:  ${parseFloat(accuracy) >= 80 ? 'PASS' : 'FAIL'}`);
    console.log('==========================================================');

    if (failures.length > 0) {
        console.log('\n  Failures:');
        for (const f of failures) {
            console.log(f);
        }
    }

    console.log('');
}

runTests();
