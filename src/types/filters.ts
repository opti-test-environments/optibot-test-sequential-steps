/**
 * Filter type definitions with complex conditional and mapped types.
 */

/** Filter comparison operators */
export type ComparisonOperator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte";

/** String-specific operators */
export type StringOperator = "contains" | "starts_with" | "ends_with" | "matches" | "icontains";

/** Array-specific operators */
export type ArrayOperator = "in" | "not_in" | "contains_all" | "contains_any" | "is_empty";

/** Logical operators */
export type LogicalOperator = "and" | "or" | "not";

/** All filter operators */
export type FilterOperator = ComparisonOperator | StringOperator | ArrayOperator;

/** Single filter condition */
export interface FilterCondition<T = unknown> {
  readonly field: string;
  readonly operator: FilterOperator;
  readonly value: T;
  readonly caseSensitive?: boolean;
}

/** Compound filter with logical operators */
export interface CompoundFilter {
  readonly operator: LogicalOperator;
  readonly conditions: readonly FilterExpression[];
}

/** Filter expression is either a condition or compound filter */
export type FilterExpression = FilterCondition | CompoundFilter;

/** Type guard for compound filter */
export function isCompoundFilter(expr: FilterExpression): expr is CompoundFilter {
  return "operator" in expr && ("conditions" in expr);
}

/** Type guard for filter condition */
export function isFilterCondition(expr: FilterExpression): expr is FilterCondition {
  return "field" in expr;
}

/** Type-safe filter builder for a given entity type */
export type EntityFilter<T> = {
  readonly [K in keyof T]?: T[K] extends string
    ? FilterCondition<string> & { readonly operator: ComparisonOperator | StringOperator }
    : T[K] extends number
    ? FilterCondition<number> & { readonly operator: ComparisonOperator }
    : T[K] extends boolean
    ? FilterCondition<boolean> & { readonly operator: "eq" | "neq" }
    : T[K] extends Date
    ? FilterCondition<Date> & { readonly operator: ComparisonOperator }
    : T[K] extends readonly (infer U)[]
    ? FilterCondition<U[]> & { readonly operator: ArrayOperator }
    : FilterCondition<T[K]>;
};

/** Preset filter definition */
export interface PresetFilter {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly expression: FilterExpression;
  readonly isDefault: boolean;
  readonly createdBy: string;
  readonly createdAt: Date;
}

/** Filter validation result */
export interface FilterValidationResult {
  readonly valid: boolean;
  readonly errors: readonly FilterValidationError[];
  readonly normalizedExpression?: FilterExpression;
}

/** Filter validation error */
export interface FilterValidationError {
  readonly path: string;
  readonly message: string;
  readonly code: "invalid_field" | "invalid_operator" | "invalid_value" | "too_complex";
}

/** Evaluate a filter condition against a value */
export function evaluateCondition<T>(value: T, condition: FilterCondition<T>): boolean {
  switch (condition.operator) {
    case "eq":
      return value === condition.value;
    case "neq":
      return value !== condition.value;
    case "gt":
      return value > condition.value;
    case "gte":
      return value >= condition.value;
    case "lt":
      return value < condition.value;
    case "lte":
      return value <= condition.value;
    case "contains": {
      if (typeof value === "string" && typeof condition.value === "string") {
        return condition.caseSensitive !== false
          ? value.includes(condition.value)
          : value.toLowerCase().includes(condition.value.toLowerCase());
      }
      return false;
    }
    case "starts_with": {
      if (typeof value === "string" && typeof condition.value === "string") {
        return value.startsWith(condition.value);
      }
      return false;
    }
    case "ends_with": {
      if (typeof value === "string" && typeof condition.value === "string") {
        return value.endsWith(condition.value);
      }
      return false;
    }
    case "icontains": {
      if (typeof value === "string" && typeof condition.value === "string") {
        return value.toLowerCase().includes(condition.value.toLowerCase());
      }
      return false;
    }
    case "matches": {
      if (typeof value === "string" && typeof condition.value === "string") {
        return new RegExp(condition.value).test(value);
      }
      return false;
    }
    case "in": {
      if (Array.isArray(condition.value)) {
        return (condition.value as unknown[]).includes(value);
      }
      return false;
    }
    case "not_in": {
      if (Array.isArray(condition.value)) {
        return !(condition.value as unknown[]).includes(value);
      }
      return true;
    }
    case "is_empty": {
      return Array.isArray(value) && value.length === 0;
    }
    case "contains_all": {
      if (Array.isArray(value) && Array.isArray(condition.value)) {
        return (condition.value as unknown[]).every((v) => (value as unknown[]).includes(v));
      }
      return false;
    }
    case "contains_any": {
      if (Array.isArray(value) && Array.isArray(condition.value)) {
        return (condition.value as unknown[]).some((v) => (value as unknown[]).includes(v));
      }
      return false;
    }
    default:
      return false;
  }
}

/** Validate a filter expression recursively */
export function validateFilter(
  expression: FilterExpression,
  allowedFields: readonly string[],
  maxDepth: number = 5,
  currentDepth: number = 0
): FilterValidationResult {
  const errors: FilterValidationError[] = [];
  if (currentDepth > maxDepth) {
    errors.push({ path: "$", message: "Filter nesting exceeds maximum depth", code: "too_complex" });
    return { valid: false, errors };
  }
  if (isCompoundFilter(expression)) {
    for (let i = 0; i < expression.conditions.length; i++) {
      const sub: FilterValidationResult = validateFilter(expression.conditions[i], allowedFields, maxDepth, currentDepth + 1);
      errors.push(...sub.errors);
    }
  } else if (isFilterCondition(expression)) {
    if (!allowedFields.includes(expression.field)) {
      errors.push({ path: expression.field, message: `Field "${expression.field}" is not filterable`, code: "invalid_field" });
    }
  }
  return { valid: errors.length === 0, errors, normalizedExpression: expression };
}
