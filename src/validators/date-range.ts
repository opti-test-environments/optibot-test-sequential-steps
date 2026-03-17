/**
 * Date range validation with overlap detection and boundary checks.
 */

/** A date range with start and end */
export interface DateRange {
  readonly start: Date;
  readonly end: Date;
}

/** Date range validation result */
export interface DateRangeValidationResult {
  readonly valid: boolean;
  readonly range: DateRange | null;
  readonly durationMs: number;
  readonly durationDays: number;
  readonly errors: readonly string[];
}

/** Date range validation options */
export interface DateRangeOptions {
  readonly maxDurationDays?: number;
  readonly minDurationDays?: number;
  readonly allowFutureDates?: boolean;
  readonly allowPastDates?: boolean;
  readonly earliestDate?: Date;
  readonly latestDate?: Date;
}

/**
 * Type guard that checks if a value is a valid DateRange.
 */
export function isDateRange(value: unknown): value is DateRange {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return obj.start instanceof Date && obj.end instanceof Date && !isNaN(obj.start.getTime()) && !isNaN(obj.end.getTime());
}

/**
 * Validates a date range with detailed results.
 * @param start - The start date
 * @param end - The end date
 * @param options - Validation options
 * @returns Detailed validation result
 */
export function validateDateRange(start: Date, end: Date, options: DateRangeOptions = {}): DateRangeValidationResult {
  const errors: string[] = [];
  const now = new Date();

  if (isNaN(start.getTime())) errors.push("Start date is invalid");
  if (isNaN(end.getTime())) errors.push("End date is invalid");

  if (errors.length > 0) {
    return { valid: false, range: null, durationMs: 0, durationDays: 0, errors };
  }

  if (start >= end) {
    errors.push("Start date must be before end date");
  }

  const durationMs = end.getTime() - start.getTime();
  const durationDays = durationMs / 86400000;

  if (options.maxDurationDays !== undefined && durationDays > options.maxDurationDays) {
    errors.push(`Duration of ${Math.round(durationDays)} days exceeds maximum of ${options.maxDurationDays} days`);
  }

  if (options.minDurationDays !== undefined && durationDays < options.minDurationDays) {
    errors.push(`Duration of ${Math.round(durationDays)} days is less than minimum of ${options.minDurationDays} days`);
  }

  if (options.allowFutureDates === false && (start > now || end > now)) {
    errors.push("Future dates are not allowed");
  }

  if (options.allowPastDates === false && (start < now || end < now)) {
    errors.push("Past dates are not allowed");
  }

  if (options.earliestDate && start < options.earliestDate) {
    errors.push(`Start date is before the earliest allowed date`);
  }

  if (options.latestDate && end > options.latestDate) {
    errors.push(`End date is after the latest allowed date`);
  }

  const range: DateRange = { start, end };
  return { valid: errors.length === 0, range: errors.length === 0 ? range : null, durationMs, durationDays, errors };
}

/**
 * Checks if two date ranges overlap.
 */
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Computes the intersection of two date ranges.
 * @returns The overlapping range or null if no overlap
 */
export function rangeIntersection(a: DateRange, b: DateRange): DateRange | null {
  if (!rangesOverlap(a, b)) return null;
  return {
    start: new Date(Math.max(a.start.getTime(), b.start.getTime())),
    end: new Date(Math.min(a.end.getTime(), b.end.getTime())),
  };
}

/**
 * Merges overlapping date ranges into a single range.
 */
export function mergeRanges(ranges: readonly DateRange[]): DateRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start.getTime() - b.start.getTime());
  const merged: DateRange[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    const current = sorted[i];
    if (current.start <= last.end) {
      merged[merged.length - 1] = {
        start: last.start,
        end: new Date(Math.max(last.end.getTime(), current.end.getTime())),
      };
    } else {
      merged.push(current);
    }
  }

  return merged;
}

/**
 * Checks if a date falls within a range.
 */
export function isDateInRange(date: Date, range: DateRange): boolean {
  return date >= range.start && date <= range.end;
}
