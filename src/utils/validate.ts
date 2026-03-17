/**
 * General validation utilities with type-safe results.
 */

/** Validation result with collected errors */
export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

/** A single validation rule */
export type ValidationRule<T> = (value: T) => string | null;

/**
 * Runs multiple validation rules against a value.
 * @param value - The value to validate
 * @param rules - Array of validation rules
 * @returns A ValidationResult with collected errors
 */
export function validate<T>(value: T, rules: readonly ValidationRule<T>[]): ValidationResult {
  const errors: string[] = [];
  for (const rule of rules) {
    const error = rule(value);
    if (error !== null) {
      errors.push(error);
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Creates a rule that checks if a string is non-empty.
 * @returns A validation rule
 */
export function required(): ValidationRule<string> {
  return (value: string) => {
    if (value.trim().length === 0) return "Value is required";
    return null;
  };
}

/**
 * Creates a rule that checks minimum string length.
 * @param min - The minimum length
 * @returns A validation rule
 */
export function minLength(min: number): ValidationRule<string> {
  return (value: string) => {
    if (value.length < min) return `Must be at least ${min} characters`;
    return null;
  };
}

/**
 * Creates a rule that checks maximum string length.
 * @param max - The maximum length
 * @returns A validation rule
 */
export function maxLength(max: number): ValidationRule<string> {
  return (value: string) => {
    if (value.length > max) return `Must be at most ${max} characters`;
    return null;
  };
}

/**
 * Creates a rule that validates a string matches a regex pattern.
 * @param pattern - The regex pattern
 * @param message - The error message
 * @returns A validation rule
 */
export function matchesPattern(pattern: RegExp, message: string): ValidationRule<string> {
  return (value: string) => {
    if (!pattern.test(value)) return message;
    return null;
  };
}

/**
 * Creates a rule that validates a number is within a range.
 * @param min - Minimum value (inclusive)
 * @param max - Maximum value (inclusive)
 * @returns A validation rule for numbers
 */
export function numberInRange(min: number, max: number): ValidationRule<number> {
  return (value: number) => {
    if (value < min || value > max) return `Must be between ${min} and ${max}`;
    return null;
  };
}

/**
 * Creates a rule that validates an array has a minimum number of items.
 * @param min - Minimum number of items
 * @returns A validation rule for arrays
 */
export function minItems<T>(min: number): ValidationRule<readonly T[]> {
  return (value: readonly T[]) => {
    if (value.length < min) return `Must have at least ${min} items`;
    return null;
  };
}

/**
 * Combines multiple validation results into one.
 * @param results - Array of validation results to combine
 * @returns A single combined ValidationResult
 */
export function combineResults(results: readonly ValidationResult[]): ValidationResult {
  const allErrors: string[] = [];
  for (const result of results) {
    allErrors.push(...result.errors);
  }
  return { valid: allErrors.length === 0, errors: allErrors };
}
