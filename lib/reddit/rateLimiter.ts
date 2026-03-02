/**
 * Rate limiter for Reddit API requests
 * Enforces 100 requests/min in FREE mode and 1000 requests/min in OAUTH mode
 */

interface RateLimitState {
  requests: number[];
  limit: number;
  windowMs: number;
}

class RateLimiter {
  private state: RateLimitState;

  constructor() {
    const apiMode = process.env.API_MODE?.toUpperCase() || 'FREE';
    const limit = apiMode === 'OAUTH' ? 1000 : 100;
    const windowMs = 60 * 1000; // 1 minute

    this.state = {
      requests: [],
      limit,
      windowMs,
    };
  }

  /**
   * Check if a request can be made
   * @returns true if request can be made, false if limit exceeded
   */
  canMakeRequest(): boolean {
    const now = Date.now();
    const windowStart = now - this.state.windowMs;

    // Remove requests outside the current window
    this.state.requests = this.state.requests.filter((timestamp) => timestamp > windowStart);

    // Check if we're under the limit
    if (this.state.requests.length < this.state.limit) {
      this.state.requests.push(now);
      return true;
    }

    return false;
  }

  /**
   * Wait until a request slot is available (for paginated fetching)
   * Polls every 500ms until a slot opens up
   */
  async waitForSlot(timeoutMs: number = 30000): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (this.canMakeRequest()) return true;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return false;
  }

  /**
   * Get the time until the next request can be made (in milliseconds)
   */
  getTimeUntilNextRequest(): number {
    if (this.canMakeRequest()) {
      return 0;
    }

    const now = Date.now();
    const windowStart = now - this.state.windowMs;

    // Find the oldest request in the window
    const oldestRequest = Math.min(...this.state.requests.filter((t) => t > windowStart));

    if (!oldestRequest || oldestRequest === Infinity) {
      return 0;
    }

    // Calculate when that request will fall out of the window
    return oldestRequest + this.state.windowMs - now;
  }

  /**
   * Get current rate limit info
   */
  getRateLimitInfo() {
    const now = Date.now();
    const windowStart = now - this.state.windowMs;
    const requestsInWindow = this.state.requests.filter((t) => t > windowStart).length;

    return {
      limit: this.state.limit,
      used: requestsInWindow,
      remaining: this.state.limit - requestsInWindow,
      resetIn: this.getTimeUntilNextRequest(),
    };
  }
}

// Singleton instance
let rateLimiterInstance: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (!rateLimiterInstance) {
    rateLimiterInstance = new RateLimiter();
  }
  return rateLimiterInstance;
}
