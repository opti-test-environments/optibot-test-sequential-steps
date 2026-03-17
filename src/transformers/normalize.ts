/**
 * Data normalization transformers for standardizing datasets.
 */

/** Normalization strategy */
export type NormalizationStrategy = "min_max" | "z_score" | "decimal_scaling" | "log";

/** Column normalization config */
export interface NormalizationConfig {
  readonly column: string;
  readonly strategy: NormalizationStrategy;
  readonly min?: number;
  readonly max?: number;
}

/** Normalization metadata for reverse transform */
export interface NormalizationMetadata {
  readonly column: string;
  readonly strategy: NormalizationStrategy;
  readonly params: Record<string, number>;
}

/**
 * Normalizes an array of numbers using min-max scaling to [0, 1].
 * @param values - The values to normalize
 * @returns Normalized values and metadata
 */
export function minMaxNormalize(values: readonly number[]): { normalized: number[]; min: number; max: number } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  if (range === 0) {
    return { normalized: values.map(() => 0), min, max };
  }
  const normalized = values.map((v) => (v - min) / range);
  return { normalized, min, max };
}

/**
 * Normalizes an array of numbers using z-score standardization.
 * @param values - The values to normalize
 * @returns Normalized values and statistics
 */
export function zScoreNormalize(values: readonly number[]): { normalized: number[]; mean: number; stdDev: number } {
  const n = values.length;
  if (n === 0) return { normalized: [], mean: 0, stdDev: 0 };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  if (stdDev === 0) {
    return { normalized: values.map(() => 0), mean, stdDev };
  }
  const normalized = values.map((v) => (v - mean) / stdDev);
  return { normalized, mean, stdDev };
}

/**
 * Normalizes using decimal scaling.
 */
export function decimalScaling(values: readonly number[]): { normalized: number[]; scaleFactor: number } {
  const maxAbs = Math.max(...values.map(Math.abs));
  if (maxAbs === 0) return { normalized: [...values], scaleFactor: 1 };
  const digits = Math.ceil(Math.log10(maxAbs + 1));
  const scaleFactor = Math.pow(10, digits);
  const normalized = values.map((v) => v / scaleFactor);
  return { normalized, scaleFactor };
}

/**
 * Normalizes using logarithmic scaling.
 */
export function logNormalize(values: readonly number[]): { normalized: number[]; base: number } {
  const base = Math.E;
  const normalized = values.map((v) => {
    if (v <= 0) return 0;
    return Math.log(v + 1);
  });
  return { normalized, base };
}

/**
 * Normalizes a dataset (array of records) across specified columns.
 * @param data - The dataset
 * @param configs - Column normalization configurations
 * @returns Normalized dataset and metadata for reversal
 */
export function normalizeDataset<T extends Record<string, unknown>>(
  data: readonly T[],
  configs: readonly NormalizationConfig[]
): { normalized: T[]; metadata: NormalizationMetadata[] } {
  const result = data.map((row) => ({ ...row })) as T[];
  const metadata: NormalizationMetadata[] = [];

  for (const config of configs) {
    const values = data.map((row) => Number(row[config.column]) || 0);
    let normalizedValues: number[];
    let params: Record<string, number>;

    switch (config.strategy) {
      case "min_max": {
        const r = minMaxNormalize(values);
        normalizedValues = r.normalized;
        params = { min: r.min, max: r.max };
        break;
      }
      case "z_score": {
        const r = zScoreNormalize(values);
        normalizedValues = r.normalized;
        params = { mean: r.mean, stdDev: r.stdDev };
        break;
      }
      case "decimal_scaling": {
        const r = decimalScaling(values);
        normalizedValues = r.normalized;
        params = { scaleFactor: r.scaleFactor };
        break;
      }
      case "log": {
        const r = logNormalize(values);
        normalizedValues = r.normalized;
        params = { base: r.base };
        break;
      }
    }

    for (let i = 0; i < result.length; i++) {
      (result[i] as Record<string, unknown>)[config.column] = normalizedValues[i];
    }

    metadata.push({ column: config.column, strategy: config.strategy, params });
  }

  return { normalized: result, metadata };
}

/**
 * Denormalizes a single value given normalization metadata.
 */
export function denormalize(value: number, meta: NormalizationMetadata): number {
  switch (meta.strategy) {
    case "min_max":
      return value * (meta.params.max - meta.params.min) + meta.params.min;
    case "z_score":
      return value * meta.params.stdDev + meta.params.mean;
    case "decimal_scaling":
      return value * meta.params.scaleFactor;
    case "log":
      return Math.exp(value) - 1;
  }
}
