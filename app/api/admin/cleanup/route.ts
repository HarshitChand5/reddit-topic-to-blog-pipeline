import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../lib/db/mongodb';
import { Topic, Question, IQuestion } from '../../../../lib/db/models';
import { calculateRelevanceScore } from '../../../../lib/services/redditService';

/**
 * GET /api/admin/cleanup
 * Administrative route to purge irrelevant questions from the database.
 * Uses the latest relevance scoring logic.
 */
export async function GET(request: NextRequest) {
    try {
        await connectDB();

        console.log('AdminCleanup: Starting database purge...');

        // Fetch all topics and questions
        const topics = await Topic.find({});
        const allQuestions = await Question.find({});

        let deletedCount = 0;
        let checkedCount = 0;
        const stats: Record<string, { total: number; deleted: number }> = {};

        for (const topic of topics) {
            // Filter questions belonging to this topic
            const topicQuestions = allQuestions.filter((q: IQuestion) =>
                q.topicId && q.topicId.toString() === topic._id.toString()
            );

            stats[topic.keyword] = { total: topicQuestions.length, deleted: 0 };

            for (const question of topicQuestions) {
                checkedCount++;

                // Calculate relevance score using the refactored functional service
                const breakdown = calculateRelevanceScore(
                    question.title,
                    question.body || '',
                    question.subreddit,
                    question.upvotes,
                    topic.keyword
                );

                // Delete if relevance score is below threshold (non-thematic)
                if (breakdown.final < 0.35) {
                    await Question.findByIdAndDelete(question._id);
                    deletedCount++;
                    stats[topic.keyword].deleted++;
                }
            }
        }

        console.log(`AdminCleanup: Purge complete. Checked: ${checkedCount}, Deleted: ${deletedCount}`);

        return NextResponse.json({
            success: true,
            message: `Database cleanup complete.`,
            summary: {
                totalChecked: checkedCount,
                totalDeleted: deletedCount
            },
            stats: {
                byTopic: stats
            }
        });
    } catch (error: any) {
        console.error('AdminCleanup Error:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
