/**
 * Batch processing service for handling large datasets efficiently.
 */

/** Batch processing options */
export interface BatchOptions {
  readonly batchSize: number;
  readonly concurrency: number;
  readonly retryAttempts?: number;
  readonly retryDelay?: number;
  readonly onBatchComplete?: (batchIndex: number, processedCount: number) => void;
  readonly onError?: (error: Error, item: unknown, index: number) => void;
}

/** Result of a batch processing run */
export interface BatchResult<T> {
  readonly successful: T[];
  readonly failed: Array<{ item: unknown; error: string; index: number }>;
  readonly totalProcessed: number;
  readonly totalFailed: number;
  readonly duration: number;
}

export class BatchProcessor<TInput, TOutput> {
  private readonly processFn: (item: TInput) => Promise<TOutput>;
  private readonly options: BatchOptions;
  private aborted: boolean;

  constructor(
    processFn: (item: TInput) => Promise<TOutput>,
    options: BatchOptions
  ) {
    this.processFn = processFn;
    this.options = options;
    this.aborted = false;
  }

  public async process(items: readonly TInput[]): Promise<BatchResult<TOutput>> {
    const startTime = Date.now();
    const successful: TOutput[] = [];
    const failed: Array<{ item: unknown; error: string; index: number }> = [];
    this.aborted = false;

    const batches = this.createBatches(items);
    let processedSoFar = 0;

    for (let batchIdx = 0; batchIdx < batches.length; batchIdx++) {
      if (this.aborted) break;
      const batch = batches[batchIdx];
      const results = await this.processBatch(batch, processedSoFar);

      for (const result of results) {
        if (result.success) {
          successful.push(result.value as TOutput);
        } else {
          failed.push({ item: result.item, error: result.error!, index: result.index });
          this.options.onError?.(new Error(result.error!), result.item, result.index);
        }
      }

      processedSoFar += batch.length;
      this.options.onBatchComplete?.(batchIdx, processedSoFar);
    }

    return {
      successful,
      failed,
      totalProcessed: successful.length,
      totalFailed: failed.length,
      duration: Date.now() - startTime,
    };
  }

  public abort(): void {
    this.aborted = true;
  }

  private createBatches(items: readonly TInput[]): TInput[][] {
    const batches: TInput[][] = [];
    for (let i = 0; i < items.length; i += this.options.batchSize) {
      batches.push(items.slice(i, i + this.options.batchSize) as TInput[]);
    }
    return batches;
  }

  private async processBatch(
    batch: TInput[],
    startIndex: number
  ): Promise<Array<{ success: boolean; value?: TOutput; error?: string; item: unknown; index: number }>> {
    const results: Array<{ success: boolean; value?: TOutput; error?: string; item: unknown; index: number }> = [];

    const chunks: TInput[][] = [];
    for (let i = 0; i < batch.length; i += this.options.concurrency) {
      chunks.push(batch.slice(i, i + this.options.concurrency));
    }

    let offset = 0;
    for (const chunk of chunks) {
      const promises = chunk.map(async (item, idx) => {
        const globalIndex = startIndex + offset + idx;
        return this.processWithRetry(item, globalIndex);
      });
      const chunkResults = await Promise.all(promises);
      results.push(...chunkResults);
      offset += chunk.length;
    }

    return results;
  }

  private async processWithRetry(
    item: TInput,
    index: number
  ): Promise<{ success: boolean; value?: TOutput; error?: string; item: unknown; index: number }> {
    const maxAttempts = this.options.retryAttempts ?? 0;
    for (let attempt = 0; attempt <= maxAttempts; attempt++) {
      try {
        const value = await this.processFn(item);
        return { success: true, value, item, index };
      } catch (err) {
        if (attempt === maxAttempts) {
          return {
            success: false,
            error: err instanceof Error ? err.message : String(err),
            item,
            index,
          };
        }
        if (this.options.retryDelay) {
          await this.delay(this.options.retryDelay);
        }
      }
    }
    return { success: false, error: "Max retries exceeded", item, index };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
