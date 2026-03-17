/**
 * Data aggregation transformers for summarizing datasets.
 */

/** Aggregation function type */
export type AggregateFunction = "sum" | "avg" | "min" | "max" | "count" | "first" | "last";

/** Aggregation specification */
export interface AggregateSpec {
  readonly column: string;
  readonly function: AggregateFunction;
  readonly alias?: string;
}

/** Group-by aggregation result */
export interface AggregateResult {
  readonly groupKey: string;
  readonly groupValue: unknown;
  readonly aggregations: Record<string, number | unknown>;
  readonly rowCount: number;
}

/**
 * Computes a single aggregate value from an array of numbers.
 * @param values - The numeric values
 * @param fn - The aggregation function to apply
 * @returns The aggregate result
 */
export function computeAggregate(values: readonly number[], fn: AggregateFunction): number {
  if (values.length === 0) return 0;
  switch (fn) {
    case "sum": return values.reduce((a, b) => a + b, 0);
    case "avg": return values.reduce((a, b) => a + b, 0) / values.length;
    case "min": return Math.min(...values);
    case "max": return Math.max(...values);
    case "count": return values.length;
    case "first": return values[0];
    case "last": return values[values.length - 1];
  }
}

/**
 * Groups records by a key and applies aggregation functions.
 * @param data - The dataset
 * @param groupBy - The column to group by
 * @param specs - Aggregation specifications
 * @returns Array of aggregation results
 */
export function aggregateBy<T extends Record<string, unknown>>(
  data: readonly T[],
  groupBy: string,
  specs: readonly AggregateSpec[]
): AggregateResult[] {
  const groups = new Map<string, T[]>();

  for (const row of data) {
    const key = String(row[groupBy] ?? "null");
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(row);
  }

  const results: AggregateResult[] = [];

  for (const [groupValue, rows] of groups) {
    const aggregations: Record<string, number | unknown> = {};

    for (const spec of specs) {
      const alias = spec.alias ?? `${spec.function}_${spec.column}`;

      if (spec.function === "first") {
        aggregations[alias] = rows.length > 0 ? rows[0][spec.column] : null;
      } else if (spec.function === "last") {
        aggregations[alias] = rows.length > 0 ? rows[rows.length - 1][spec.column] : null;
      } else if (spec.function === "count") {
        aggregations[alias] = rows.length;
      } else {
        const values = rows.map((r) => Number(r[spec.column]) || 0);
        aggregations[alias] = computeAggregate(values, spec.function);
      }
    }

    results.push({
      groupKey: groupBy,
      groupValue,
      aggregations,
      rowCount: rows.length,
    });
  }

  return results;
}

/**
 * Computes a running/cumulative aggregate over a dataset.
 * @param values - The numeric values
 * @param fn - The aggregation function
 * @returns Array of running aggregate values
 */
export function runningAggregate(values: readonly number[], fn: AggregateFunction): number[] {
  const results: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const window = values.slice(0, i + 1);
    results.push(computeAggregate(window, fn));
  }
  return results;
}

/**
 * Computes a moving window aggregate.
 * @param values - The numeric values
 * @param windowSize - The window size
 * @param fn - The aggregation function
 * @returns Array of windowed aggregate values
 */
export function movingAggregate(
  values: readonly number[],
  windowSize: number,
  fn: AggregateFunction
): number[] {
  if (windowSize <= 0) throw new RangeError("Window size must be positive");
  const results: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - windowSize + 1);
    const window = values.slice(start, i + 1);
    results.push(computeAggregate(window, fn));
  }
  return results;
}

/**
 * Pivots grouped aggregation results into a flat record.
 */
export function pivotResults(results: readonly AggregateResult[]): Record<string, Record<string, unknown>> {
  const pivoted: Record<string, Record<string, unknown>> = {};
  for (const result of results) {
    const key = String(result.groupValue);
    pivoted[key] = { ...result.aggregations, _count: result.rowCount };
  }
  return pivoted;
}
