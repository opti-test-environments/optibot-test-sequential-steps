/**
 * Numeric validation utilities with precision and range checking.
 */

/** Numeric validation result */
export interface NumericValidationResult {
  readonly valid: boolean;
  readonly value: number | null;
  readonly errors: readonly string[];
}

/** Numeric validation options */
export interface NumericValidationOptions {
  readonly min?: number;
  readonly max?: number;
  readonly integer?: boolean;
  readonly positive?: boolean;
  readonly allowZero?: boolean;
  readonly maxDecimalPlaces?: number;
  readonly allowNaN?: boolean;
  readonly allowInfinity?: boolean;
}

/**
 * Type guard that checks if a value is a finite number.
 */
export function isNumeric(value: unknown): value is number {
  return typeof value === "number" && isFinite(value);
}

/**
 * Type guard for positive integers.
 */
export function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * Type guard for non-negative numbers.
 */
export function isNonNegative(value: unknown): value is number {
  return typeof value === "number" && isFinite(value) && value >= 0;
}

/**
 * Validates a numeric value with detailed options.
 * @param value - The value to validate
 * @param options - Validation options
 * @returns Detailed validation result
 */
export function validateNumeric(value: unknown, options: NumericValidationOptions = {}): NumericValidationResult {
  const errors: string[] = [];

  if (typeof value !== "number") {
    return { valid: false, value: null, errors: [`Expected number but got ${typeof value}`] };
  }

  if (isNaN(value) && !options.allowNaN) {
    return { valid: false, value: null, errors: ["Value is NaN"] };
  }

  if (!isFinite(value) && !isNaN(value) && !options.allowInfinity) {
    return { valid: false, value: null, errors: ["Value is Infinity"] };
  }

  if (options.integer && !Number.isInteger(value)) {
    errors.push("Value must be an integer");
  }

  if (options.positive && value <= 0) {
    errors.push("Value must be positive");
  }

  if (options.allowZero === false && value === 0) {
    errors.push("Value must not be zero");
  }

  if (options.min !== undefined && value < options.min) {
    errors.push(`Value ${value} is less than minimum ${options.min}`);
  }

  if (options.max !== undefined && value > options.max) {
    errors.push(`Value ${value} exceeds maximum ${options.max}`);
  }

  if (options.maxDecimalPlaces !== undefined) {
    const decimalStr = String(value).split(".")[1] ?? "";
    if (decimalStr.length > options.maxDecimalPlaces) {
      errors.push(`Value has ${decimalStr.length} decimal places, maximum is ${options.maxDecimalPlaces}`);
    }
  }

  return { valid: errors.length === 0, value: errors.length === 0 ? value : null, errors };
}

/**
 * Validates that a string represents a valid number.
 * @param input - The string to validate
 * @param options - Validation options
 * @returns Validation result with parsed number
 */
export function validateNumericString(input: string, options: NumericValidationOptions = {}): NumericValidationResult {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { valid: false, value: null, errors: ["Input is empty"] };
  }
  const parsed = Number(trimmed);
  return validateNumeric(parsed, options);
}

/**
 * Checks if a number is within a percentage tolerance of a target.
 * @param value - The value to check
 * @param target - The target value
 * @param tolerancePercent - The tolerance percentage (0-100)
 * @returns True if within tolerance
 */
export function isWithinTolerance(value: number, target: number, tolerancePercent: number): boolean {
  if (target === 0) return Math.abs(value) <= tolerancePercent / 100;
  const percentDiff = Math.abs((value - target) / target) * 100;
  return percentDiff <= tolerancePercent;
}

/**
 * Counts the number of decimal places in a number.
 */
export function countDecimalPlaces(value: number): number {
  const str = String(value);
  const decimalIndex = str.indexOf(".");
  if (decimalIndex === -1) return 0;
  return str.length - decimalIndex - 1;
}
