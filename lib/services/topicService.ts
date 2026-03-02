import connectDB from '../db/mongodb';
import { Topic, Question, ITopic, IQuestion } from '../db/models';
import { redditService, RedditPost } from './redditService';
import { getRateLimiter } from '../reddit/rateLimiter';

/**
 * Topic service for managing topics and questions
 */

/**
 * Create or find a topic by keyword
 */
export async function findOrCreateTopic(keyword: string, mode: 'FREE' | 'OAUTH'): Promise<ITopic> {
  await connectDB();
  const normalizedKeyword = keyword.toLowerCase().trim();
  let topic = await Topic.findOne({ keyword: normalizedKeyword });

  if (!topic) {
    topic = await Topic.create({
      keyword: normalizedKeyword,
      mode,
      searchCount: 0,
    });
  }
  return topic;
}

/**
 * Check if topic data needs refresh
 */
export function shouldRefreshTopic(topic: ITopic): boolean {
  if (!topic.lastFetchedAt) return true;
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  return topic.lastFetchedAt < oneHourAgo;
}

/**
 * Search Reddit and store questions for a topic
 */
export async function refreshTopicQuestions(topicId: string, keyword: string, limit: number = 50): Promise<{
  refreshed: boolean;
  fromCache: boolean;
  questionsCount: number;
  rateLimited: boolean;
}> {
  await connectDB();
  const topic = await Topic.findById(topicId);
  if (!topic) throw new Error('Topic not found');

  // We refresh if explicitly requested or if time passed
  if (!shouldRefreshTopic(topic)) {
    const existingCount = await Question.countDocuments({ topicId });
    return { refreshed: false, fromCache: false, questionsCount: existingCount, rateLimited: false };
  }

  let posts: RedditPost[] = [];
  let fromCache = false;
  let rateLimited = false;

  try {
    const rateLimiter = getRateLimiter();
    if (!rateLimiter.canMakeRequest()) {
      rateLimited = true;
      const existingCount = await Question.countDocuments({ topicId });
      return { refreshed: false, fromCache: false, questionsCount: existingCount, rateLimited: true };
    }

    const searchResult = await redditService.searchReddit(keyword, limit);
    posts = searchResult.posts;
    fromCache = searchResult.fromCache;
  } catch (error: any) {
    console.error('Error fetching Reddit data:', error.message);
    if (error.message.includes('Rate limit')) rateLimited = true;
    const existingCount = await Question.countDocuments({ topicId });
    return { refreshed: false, fromCache: false, questionsCount: existingCount, rateLimited };
  }

  const questions = redditService.filterQuestions(posts, keyword);

  // Trim to limit before saving to prioritize DB space for top results
  const topQuestions = questions.sort((a, b) => b.score - a.score).slice(0, limit);

  let upsertedCount = 0;
  for (const post of topQuestions) {
    try {
      await Question.findOneAndUpdate(
        { redditId: post.id },
        {
          $set: {
            topicId: topic._id,
            subreddit: post.subreddit,
            title: post.title,
            body: post.selftext,
            flair: post.link_flair_text,
            upvotes: post.score,
            url: post.url,
            createdAt: new Date(post.created_utc),
            isQuestion: true,
          },
          $setOnInsert: { insertedAt: new Date() },
        },
        { upsert: true, new: true }
      );
      upsertedCount++;
    } catch (error) {
      console.error(`Error upserting question ${post.id}:`, error);
    }
  }

  await Topic.findByIdAndUpdate(topicId, {
    lastFetchedAt: new Date(),
    $inc: { searchCount: 1 },
  });

  return { refreshed: true, fromCache, questionsCount: upsertedCount, rateLimited: false };
}

/**
 * Get all questions for a topic
 */
export async function getTopicQuestions(topicId: string): Promise<IQuestion[]> {
  await connectDB();
  return Question.find({ topicId }).sort({ upvotes: -1, createdAt: -1 }).exec();
}

/**
 * Get search history
 */
export async function getSearchHistory(): Promise<any[]> {
  await connectDB();
  const topics = await Topic.find().sort({ updatedAt: -1 }).limit(10).exec();
  return Promise.all(
    topics.map(async (topic) => {
      const count = await Question.countDocuments({ topicId: topic._id });
      return {
        id: topic._id.toString(),
        keyword: topic.keyword,
        questionCount: count,
        updatedAt: topic.updatedAt,
      };
    })
  );
}

/**
 * Delete a topic and its questions
 */
export async function deleteTopic(topicId: string): Promise<boolean> {
  await connectDB();
  console.log(`TopicService: Deleting topic ${topicId}`);
  try {
    const result = await Topic.findByIdAndDelete(topicId);
    if (result) {
      const questionResult = await Question.deleteMany({ topicId: result._id });
      console.log(`TopicService: Deleted topic ${result.keyword} and ${questionResult.deletedCount} questions`);
      return true;
    }
    return false;
  } catch (error) {
    console.error(`TopicService: Error deleting topic ${topicId}:`, error);
    throw error;
  }
}

// Backwards compatibility export
export const topicService = {
  findOrCreateTopic,
  shouldRefreshTopic,
  refreshTopicQuestions,
  getTopicQuestions,
  getSearchHistory,
  deleteTopic
};
