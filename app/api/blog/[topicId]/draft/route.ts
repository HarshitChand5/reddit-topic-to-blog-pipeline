import { NextRequest, NextResponse } from 'next/server';
import { topicService } from '@/lib/services/topicService';
import { blogService } from '@/lib/services/blogService';
import { Topic } from '@/lib/db/models';
import connectDB from '@/lib/db/mongodb';

/**
 * GET /api/blog/[topicId]/draft
 * Returns a blog draft generated from stored questions
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ topicId: string }> | { topicId: string } }
) {
  try {
    const { topicId } = await Promise.resolve(params);

    if (!topicId) {
      return NextResponse.json(
        { error: 'Topic ID is required' },
        { status: 400 }
      );
    }

    await connectDB();

    // Verify topic exists
    const topic = await Topic.findById(topicId);
    if (!topic) {
      return NextResponse.json(
        { error: 'Topic not found' },
        { status: 404 }
      );
    }

    // Get all questions for the topic
    const questions = await topicService.getTopicQuestions(topicId);

    if (questions.length === 0) {
      return NextResponse.json(
        { error: 'No questions found for this topic' },
        { status: 404 }
      );
    }

    // Generate blog draft
    const draft = blogService.generateDraft(topic.keyword, questions);

    return NextResponse.json({
      draft,
      topicId,
      keyword: topic.keyword,
      questionsCount: questions.length,
    });
  } catch (error: any) {
    console.error('Error in /api/blog/[topicId]/draft:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
