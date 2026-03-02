import { NextRequest, NextResponse } from 'next/server';
import { findOrCreateTopic, refreshTopicQuestions } from '@/lib/services/topicService';

/**
 * POST /api/reddit/search
 * Searches Reddit for a keyword, creates/loads a topic, and stores questions
 */
export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const keyword = searchParams.get('keyword');
    const limitParam = searchParams.get('limit');
    let limit = 50; // Default

    if (limitParam) {
      const parsed = parseInt(limitParam, 10);
      if (!isNaN(parsed)) {
        limit = Math.max(10, Math.min(1000, parsed));
      }
    }

    if (!keyword || keyword.trim().length === 0) {
      return NextResponse.json(
        { error: 'Keyword is required' },
        { status: 400 }
      );
    }

    const apiMode = (process.env.API_MODE?.toUpperCase() || 'FREE') as 'FREE' | 'OAUTH';

    // Find or create topic
    const topic = await findOrCreateTopic(keyword.trim(), apiMode);

    // Refresh questions if needed
    const result = await refreshTopicQuestions(topic._id.toString(), topic.keyword, limit);

    return NextResponse.json({
      topicId: topic._id.toString(),
      keyword: topic.keyword,
      refreshed: result.refreshed,
      fromCache: result.fromCache,
      questionsCount: result.questionsCount,
      rateLimited: result.rateLimited,
    });
  } catch (error: any) {
    console.error('Error in /api/reddit/search:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
