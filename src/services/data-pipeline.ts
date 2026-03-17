/**
 * Core data pipeline service for composing transformation stages.
 */

/** A pipeline stage that transforms data */
export interface PipelineStage<TIn, TOut> {
  readonly name: string;
  execute(input: TIn): Promise<TOut>;
}

/** Pipeline execution result */
export interface PipelineResult<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
  readonly stagesExecuted: number;
  readonly totalDuration: number;
  readonly stageDurations: Record<string, number>;
}

/** Pipeline options */
export interface PipelineOptions {
  readonly timeout?: number;
  readonly continueOnError?: boolean;
  readonly onStageComplete?: (stageName: string, duration: number) => void;
}

export class DataPipeline<TInput, TOutput> {
  private readonly stages: Array<PipelineStage<unknown, unknown>>;
  private readonly options: PipelineOptions;

  constructor(options: PipelineOptions = {}) {
    this.stages = [];
    this.options = options;
  }

  public addStage<TIn, TOut>(stage: PipelineStage<TIn, TOut>): DataPipeline<TInput, TOutput> {
    this.stages.push(stage as PipelineStage<unknown, unknown>);
    return this;
  }

  public async execute(input: TInput): Promise<PipelineResult<TOutput>> {
    const stageDurations: Record<string, number> = {};
    let current: unknown = input;
    let stagesExecuted = 0;
    const startTime = Date.now();

    for (const stage of this.stages) {
      const stageStart = Date.now();
      try {
        if (this.options.timeout) {
          current = await this.withTimeout(stage.execute(current), this.options.timeout);
        } else {
          current = await stage.execute(current);
        }
        stagesExecuted++;
        const duration = Date.now() - stageStart;
        stageDurations[stage.name] = duration;
        this.options.onStageComplete?.(stage.name, duration);
      } catch (err) {
        const duration = Date.now() - stageStart;
        stageDurations[stage.name] = duration;
        if (!this.options.continueOnError) {
          return {
            success: false,
            data: null,
            error: err instanceof Error ? err.message : String(err),
            stagesExecuted,
            totalDuration: Date.now() - startTime,
            stageDurations,
          };
        }
      }
    }

    return {
      success: true,
      data: current as TOutput,
      error: null,
      stagesExecuted,
      totalDuration: Date.now() - startTime,
      stageDurations,
    };
  }

  public getStageNames(): string[] {
    return this.stages.map((s) => s.name);
  }

  public getStageCount(): number {
    return this.stages.length;
  }

  public removeStage(name: string): boolean {
    const index = this.stages.findIndex((s) => s.name === name);
    if (index === -1) return false;
    this.stages.splice(index, 1);
    return true;
  }

  public clear(): void {
    this.stages.length = 0;
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Stage timed out after ${ms}ms`)), ms);
      promise
        .then((val) => { clearTimeout(timer); resolve(val); })
        .catch((err) => { clearTimeout(timer); reject(err); });
    });
  }
}

/**
 * Creates a simple mapping stage.
 */
export function createMapStage<TIn, TOut>(
  name: string,
  mapFn: (input: TIn) => TOut | Promise<TOut>
): PipelineStage<TIn, TOut> {
  return {
    name,
    async execute(input: TIn): Promise<TOut> {
      return mapFn(input);
    },
  };
}

/**
 * Creates a filtering stage for arrays.
 */
export function createFilterStage<T>(
  name: string,
  predicate: (item: T) => boolean
): PipelineStage<T[], T[]> {
  return {
    name,
    async execute(input: T[]): Promise<T[]> {
      return input.filter(predicate);
    },
  };
}
