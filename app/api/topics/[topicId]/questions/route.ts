import { NextRequest, NextResponse } from 'next/server';
import { topicService } from '@/lib/services/topicService';

/**
 * GET /api/topics/[topicId]/questions
 * Returns all questions for a topic
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ topicId: string }> }
) {
  try {
    const { topicId } = await params;

    if (!topicId) {
      return NextResponse.json(
        { error: 'Topic ID is required' },
        { status: 400 }
      );
    }

    const questions = await topicService.getTopicQuestions(topicId);

    // Format for frontend
    const formattedQuestions = questions.map((q) => ({
      id: q._id.toString(),
      redditId: q.redditId,
      title: q.title,
      subreddit: q.subreddit,
      upvotes: q.upvotes,
      url: q.url,
      flair: q.flair,
      body: q.body,
      createdAt: q.createdAt,
    }));

    return NextResponse.json({
      questions: formattedQuestions,
      count: formattedQuestions.length,
    });
  } catch (error: any) {
    console.error('Error in /api/topics/[topicId]/questions:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
