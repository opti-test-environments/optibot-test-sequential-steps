/**
 * Retry handler service with configurable backoff strategies.
 */

/** Backoff strategy type */
export type BackoffStrategy = "constant" | "linear" | "exponential" | "jitter";

/** Retry configuration */
export interface RetryConfig {
  readonly maxAttempts: number;
  readonly initialDelay: number;
  readonly maxDelay: number;
  readonly backoff: BackoffStrategy;
  readonly multiplier?: number;
  readonly retryOn?: (error: Error) => boolean;
}

/** Result of a retried operation */
export interface RetryResult<T> {
  readonly success: boolean;
  readonly value: T | null;
  readonly error: Error | null;
  readonly attempts: number;
  readonly totalDelay: number;
  readonly delays: number[];
}

/** Default retry config */
const DEFAULT_CONFIG: RetryConfig = {
  maxAttempts: 3,
  initialDelay: 100,
  maxDelay: 5000,
  backoff: "exponential",
  multiplier: 2,
};

export class RetryHandler {
  private readonly config: RetryConfig;

  constructor(config?: Partial<RetryConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  public async execute<T>(operation: () => Promise<T>): Promise<RetryResult<T>> {
    const delays: number[] = [];
    let totalDelay = 0;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      try {
        const value = await operation();
        return {
          success: true,
          value,
          error: null,
          attempts: attempt,
          totalDelay,
          delays,
        };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));

        if (this.config.retryOn && !this.config.retryOn(lastError)) {
          return {
            success: false,
            value: null,
            error: lastError,
            attempts: attempt,
            totalDelay,
            delays,
          };
        }

        if (attempt < this.config.maxAttempts) {
          const delay = this.calculateDelay(attempt);
          delays.push(delay);
          totalDelay += delay;
          await this.sleep(delay);
        }
      }
    }

    return {
      success: false,
      value: null,
      error: lastError,
      attempts: this.config.maxAttempts,
      totalDelay,
      delays,
    };
  }

  public calculateDelay(attempt: number): number {
    let delay: number;

    switch (this.config.backoff) {
      case "constant":
        delay = this.config.initialDelay;
        break;
      case "linear":
        delay = this.config.initialDelay * attempt;
        break;
      case "exponential": {
        const multiplier = this.config.multiplier ?? 2;
        delay = this.config.initialDelay * Math.pow(multiplier, attempt - 1);
        break;
      }
      case "jitter": {
        const multiplier = this.config.multiplier ?? 2;
        const base = this.config.initialDelay * Math.pow(multiplier, attempt - 1);
        delay = base * (0.5 + Math.random() * 0.5);
        break;
      }
    }

    return Math.min(delay, this.config.maxDelay);
  }

  public getConfig(): RetryConfig {
    return { ...this.config };
  }

  public shouldRetry(attempt: number, error: Error): boolean {
    if (attempt >= this.config.maxAttempts) return false;
    if (this.config.retryOn) return this.config.retryOn(error);
    return true;
  }

  public getDelaySequence(): number[] {
    const delays: number[] = [];
    for (let i = 1; i < this.config.maxAttempts; i++) {
      delays.push(this.calculateDelay(i));
    }
    return delays;
  }

  public getTotalMaxDelay(): number {
    return this.getDelaySequence().reduce((sum, d) => sum + d, 0);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Convenience function to retry an operation with default settings.
 */
export async function withRetry<T>(
  operation: () => Promise<T>,
  config?: Partial<RetryConfig>
): Promise<T> {
  const handler = new RetryHandler(config);
  const result = await handler.execute(operation);
  if (result.success && result.value !== null) {
    return result.value;
  }
  throw result.error ?? new Error("Retry failed");
}
