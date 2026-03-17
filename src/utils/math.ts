/**
 * Mathematical and statistical utility functions for data pipeline processing.
 * Provides common numerical operations with full type safety.
 */

/**
 * Calculates the arithmetic mean of a numeric array.
 * @param values - Array of numbers to average
 * @returns The arithmetic mean, or NaN if the array is empty
 */
export function mean(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sum = values.reduce((acc, val) => acc + val, 0);
  return sum / values.length;
}

/**
 * Calculates the median value of a numeric array.
 * @param values - Array of numbers
 * @returns The median value, or NaN if the array is empty
 */
export function median(values: readonly number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

/**
 * Calculates the standard deviation of a numeric array.
 * @param values - Array of numbers
 * @param population - If true, calculates population std dev; otherwise sample
 * @returns The standard deviation
 */
export function standardDeviation(values: readonly number[], population: boolean = false): number {
  if (values.length === 0) return NaN;
  const avg = mean(values);
  const squaredDiffs = values.map((val) => Math.pow(val - avg, 2));
  const divisor = population ? values.length : values.length - 1;
  if (divisor === 0) return 0;
  return Math.sqrt(squaredDiffs.reduce((acc, val) => acc + val, 0) / divisor);
}

/**
 * Calculates the percentile value from a sorted dataset.
 * @param values - Array of numbers
 * @param percentile - The percentile to calculate (0-100)
 * @returns The value at the given percentile
 */
export function percentile(values: readonly number[], percentile: number): number {
  if (values.length === 0) return NaN;
  if (percentile < 0 || percentile > 100) {
    throw new RangeError("Percentile must be between 0 and 100");
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = (percentile / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  const weight = index - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Clamps a number between a minimum and maximum value.
 * @param value - The value to clamp
 * @param min - Minimum bound
 * @param max - Maximum bound
 * @returns The clamped value
 */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) throw new RangeError("min must be less than or equal to max");
  return Math.min(Math.max(value, min), max);
}

/**
 * Rounds a number to a specified number of decimal places.
 * @param value - The number to round
 * @param decimals - Number of decimal places
 * @returns The rounded number
 */
export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Calculates the weighted average of values with corresponding weights.
 * @param values - Array of numeric values
 * @param weights - Array of weights corresponding to each value
 * @returns The weighted average
 */
export function weightedAverage(values: readonly number[], weights: readonly number[]): number {
  if (values.length !== weights.length) {
    throw new Error("Values and weights must have the same length");
  }
  if (values.length === 0) return NaN;
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  if (totalWeight === 0) return NaN;
  const weightedSum = values.reduce((acc, val, idx) => acc + val * weights[idx], 0);
  return weightedSum / totalWeight;
}

/**
 * Computes the linear interpolation between two values.
 * @param start - Start value
 * @param end - End value
 * @param t - Interpolation factor (0-1)
 * @returns The interpolated value
 */
export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * clamp(t, 0, 1);
}
