/**
 * Data filtering transformers with composable filter expressions.
 */

/** Comparison operators */
export type ComparisonOp = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "nin" | "contains" | "startsWith" | "endsWith";

/** A single filter condition */
export interface FilterCondition {
  readonly field: string;
  readonly operator: ComparisonOp;
  readonly value: unknown;
}

/** Logical combination of filters */
export type FilterExpression =
  | { readonly type: "condition"; readonly condition: FilterCondition }
  | { readonly type: "and"; readonly expressions: readonly FilterExpression[] }
  | { readonly type: "or"; readonly expressions: readonly FilterExpression[] }
  | { readonly type: "not"; readonly expression: FilterExpression };

/**
 * Evaluates a comparison between a field value and a filter value.
 * @param fieldValue - The actual field value
 * @param operator - The comparison operator
 * @param filterValue - The value to compare against
 * @returns True if the comparison matches
 */
export function evaluateComparison(fieldValue: unknown, operator: ComparisonOp, filterValue: unknown): boolean {
  switch (operator) {
    case "eq":
      return fieldValue === filterValue;
    case "neq":
      return fieldValue !== filterValue;
    case "gt":
      return typeof fieldValue === "number" && typeof filterValue === "number" && fieldValue > filterValue;
    case "gte":
      return typeof fieldValue === "number" && typeof filterValue === "number" && fieldValue >= filterValue;
    case "lt":
      return typeof fieldValue === "number" && typeof filterValue === "number" && fieldValue < filterValue;
    case "lte":
      return typeof fieldValue === "number" && typeof filterValue === "number" && fieldValue <= filterValue;
    case "in":
      return Array.isArray(filterValue) && filterValue.includes(fieldValue);
    case "nin":
      return Array.isArray(filterValue) && !filterValue.includes(fieldValue);
    case "contains":
      return typeof fieldValue === "string" && typeof filterValue === "string" && fieldValue.includes(filterValue);
    case "startsWith":
      return typeof fieldValue === "string" && typeof filterValue === "string" && fieldValue.startsWith(filterValue);
    case "endsWith":
      return typeof fieldValue === "string" && typeof filterValue === "string" && fieldValue.endsWith(filterValue);
  }
}

/**
 * Evaluates a filter expression against a data record.
 * @param record - The data record
 * @param expression - The filter expression
 * @returns True if the record matches the expression
 */
export function evaluateExpression(record: Record<string, unknown>, expression: FilterExpression): boolean {
  switch (expression.type) {
    case "condition": {
      const fieldValue = getFieldValue(record, expression.condition.field);
      return evaluateComparison(fieldValue, expression.condition.operator, expression.condition.value);
    }
    case "and":
      return expression.expressions.every((expr) => evaluateExpression(record, expr));
    case "or":
      return expression.expressions.some((expr) => evaluateExpression(record, expr));
    case "not":
      return !evaluateExpression(record, expression.expression);
  }
}

/**
 * Filters an array of records using a filter expression.
 * @param data - The dataset
 * @param expression - The filter expression
 * @returns Filtered dataset
 */
export function filterData<T extends Record<string, unknown>>(
  data: readonly T[],
  expression: FilterExpression
): T[] {
  return data.filter((record) => evaluateExpression(record, expression));
}

/**
 * Creates a simple equality filter condition.
 */
export function eq(field: string, value: unknown): FilterExpression {
  return { type: "condition", condition: { field, operator: "eq", value } };
}

/**
 * Creates a greater-than filter condition.
 */
export function gt(field: string, value: number): FilterExpression {
  return { type: "condition", condition: { field, operator: "gt", value } };
}

/**
 * Creates a less-than filter condition.
 */
export function lt(field: string, value: number): FilterExpression {
  return { type: "condition", condition: { field, operator: "lt", value } };
}

/**
 * Combines filter expressions with AND logic.
 */
export function and(...expressions: FilterExpression[]): FilterExpression {
  return { type: "and", expressions };
}

/**
 * Combines filter expressions with OR logic.
 */
export function or(...expressions: FilterExpression[]): FilterExpression {
  return { type: "or", expressions };
}

/**
 * Negates a filter expression.
 */
export function not(expression: FilterExpression): FilterExpression {
  return { type: "not", expression };
}

function getFieldValue(record: Record<string, unknown>, field: string): unknown {
  const parts = field.split(".");
  let current: unknown = record;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}
