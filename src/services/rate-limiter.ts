/**
 * Rate limiter service using token bucket and sliding window algorithms.
 */

/** Rate limiter algorithm */
export type RateLimitAlgorithm = "token_bucket" | "sliding_window" | "fixed_window";

/** Rate limit configuration */
export interface RateLimitConfig {
  readonly maxRequests: number;
  readonly windowMs: number;
  readonly algorithm: RateLimitAlgorithm;
}

/** Rate limit check result */
export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfter: number | null;
  readonly limit: number;
}

/** Internal tracking for a rate-limited key */
interface BucketState {
  tokens: number;
  lastRefill: number;
  requests: number[];
  windowStart: number;
}

export class RateLimiter {
  private readonly config: RateLimitConfig;
  private readonly buckets: Map<string, BucketState>;

  constructor(config: RateLimitConfig) {
    this.config = config;
    this.buckets = new Map();
  }

  public check(key: string): RateLimitResult {
    switch (this.config.algorithm) {
      case "token_bucket":
        return this.checkTokenBucket(key);
      case "sliding_window":
        return this.checkSlidingWindow(key);
      case "fixed_window":
        return this.checkFixedWindow(key);
    }
  }

  public consume(key: string): RateLimitResult {
    const result = this.check(key);
    if (!result.allowed) return result;

    const state = this.getOrCreateState(key);
    switch (this.config.algorithm) {
      case "token_bucket":
        this.refillTokens(state);
        state.tokens--;
        break;
      case "sliding_window":
        state.requests.push(Date.now());
        break;
      case "fixed_window":
        state.requests.push(Date.now());
        break;
    }

    return {
      allowed: true,
      remaining: result.remaining - 1,
      retryAfter: null,
      limit: this.config.maxRequests,
    };
  }

  public reset(key: string): void {
    this.buckets.delete(key);
  }

  public resetAll(): void {
    this.buckets.clear();
  }

  public getState(key: string): { remaining: number; windowMs: number } | null {
    const state = this.buckets.get(key);
    if (!state) return null;
    const result = this.check(key);
    return { remaining: result.remaining, windowMs: this.config.windowMs };
  }

  public getActiveKeys(): string[] {
    return [...this.buckets.keys()];
  }

  private getOrCreateState(key: string): BucketState {
    let state = this.buckets.get(key);
    if (!state) {
      state = {
        tokens: this.config.maxRequests,
        lastRefill: Date.now(),
        requests: [],
        windowStart: Date.now(),
      };
      this.buckets.set(key, state);
    }
    return state;
  }

  private refillTokens(state: BucketState): void {
    const now = Date.now();
    const elapsed = now - state.lastRefill;
    const refillRate = this.config.maxRequests / this.config.windowMs;
    const tokensToAdd = elapsed * refillRate;
    state.tokens = Math.min(this.config.maxRequests, state.tokens + tokensToAdd);
    state.lastRefill = now;
  }

  private checkTokenBucket(key: string): RateLimitResult {
    const state = this.getOrCreateState(key);
    this.refillTokens(state);
    if (state.tokens >= 1) {
      return { allowed: true, remaining: Math.floor(state.tokens), retryAfter: null, limit: this.config.maxRequests };
    }
    const refillRate = this.config.maxRequests / this.config.windowMs;
    const retryAfter = Math.ceil((1 - state.tokens) / refillRate);
    return { allowed: false, remaining: 0, retryAfter, limit: this.config.maxRequests };
  }

  private checkSlidingWindow(key: string): RateLimitResult {
    const state = this.getOrCreateState(key);
    const now = Date.now();
    const windowStart = now - this.config.windowMs;
    state.requests = state.requests.filter((t) => t > windowStart);
    const remaining = this.config.maxRequests - state.requests.length;
    if (remaining > 0) {
      return { allowed: true, remaining, retryAfter: null, limit: this.config.maxRequests };
    }
    const oldestInWindow = state.requests[0] ?? now;
    const retryAfter = oldestInWindow + this.config.windowMs - now;
    return { allowed: false, remaining: 0, retryAfter, limit: this.config.maxRequests };
  }

  private checkFixedWindow(key: string): RateLimitResult {
    const state = this.getOrCreateState(key);
    const now = Date.now();
    if (now - state.windowStart > this.config.windowMs) {
      state.windowStart = now;
      state.requests = [];
    }
    const remaining = this.config.maxRequests - state.requests.length;
    if (remaining > 0) {
      return { allowed: true, remaining, retryAfter: null, limit: this.config.maxRequests };
    }
    const retryAfter = state.windowStart + this.config.windowMs - now;
    return { allowed: false, remaining: 0, retryAfter, limit: this.config.maxRequests };
  }
}
