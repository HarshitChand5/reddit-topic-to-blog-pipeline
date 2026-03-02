import Snoowrap from 'snoowrap';

/**
 * Centralized Snoowrap client factory
 * Reads API_MODE from environment and configures accordingly
 */
export function createSnoowrapClient(): Snoowrap {
  const apiMode = process.env.API_MODE?.toUpperCase() || 'FREE';

  if (apiMode === 'OAUTH') {
    // OAuth mode - requires full credentials
    const clientId = process.env.REDDIT_CLIENT_ID;
    const clientSecret = process.env.REDDIT_CLIENT_SECRET;
    const refreshToken = process.env.REDDIT_REFRESH_TOKEN;
    const userAgent = process.env.REDDIT_USER_AGENT || 'reddit-blog-generator/1.0.0';

    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error('OAuth mode requires REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, and REDDIT_REFRESH_TOKEN');
    }

    return new Snoowrap({
      userAgent,
      clientId,
      clientSecret,
      refreshToken,
    });
  } else {
    // FREE mode - only requires user agent
    const userAgent = process.env.REDDIT_USER_AGENT;

    if (!userAgent) {
      throw new Error('FREE mode requires REDDIT_USER_AGENT environment variable');
    }

    return new Snoowrap({
      userAgent,
    });
  }
}

// Singleton instance
let clientInstance: Snoowrap | null = null;

export function getSnoowrapClient(): Snoowrap {
  if (!clientInstance) {
    clientInstance = createSnoowrapClient();
  }
  return clientInstance;
}
