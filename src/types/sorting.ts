/**
 * Sorting type definitions with complex generics and utility types.
 */

/** Sort direction */
export type SortDirection = "asc" | "desc";

/** Null handling in sorting */
export type NullPosition = "first" | "last" | "default";

/** Single sort criterion */
export interface SortCriterion<T = unknown> {
  readonly field: keyof T & string;
  readonly direction: SortDirection;
  readonly nulls: NullPosition;
  readonly priority: number;
}

/** Multi-field sort specification */
export interface SortSpecification<T = unknown> {
  readonly criteria: readonly SortCriterion<T>[];
  readonly maxCriteria: number;
  readonly defaultSort: SortCriterion<T>;
}

/** Sort-safe fields for a given type (only sortable primitive types) */
export type SortableFields<T> = {
  [K in keyof T]: T[K] extends string | number | Date | boolean ? K : never;
}[keyof T];

/** Sort request from API */
export interface SortRequest {
  readonly field: string;
  readonly direction: SortDirection;
}

/** Validated sort configuration */
export interface ValidatedSort<T> {
  readonly criteria: readonly SortCriterion<T>[];
  readonly warnings: readonly string[];
}

/** Sort field metadata for discoverability */
export interface SortFieldMeta<T = unknown> {
  readonly field: keyof T & string;
  readonly label: string;
  readonly defaultDirection: SortDirection;
  readonly dataType: "string" | "number" | "date" | "boolean";
  readonly sortable: boolean;
}

/** Comparison function type */
export type CompareFn<T> = (a: T, b: T) => number;

/** Build a comparator from sort criteria */
export function buildComparator<T extends Record<string, unknown>>(
  criteria: readonly SortCriterion<T>[]
): CompareFn<T> {
  const sortedCriteria: readonly SortCriterion<T>[] = [...criteria].sort(
    (a, b) => a.priority - b.priority
  );

  return (a: T, b: T): number => {
    for (const criterion of sortedCriteria) {
      const aVal: unknown = a[criterion.field];
      const bVal: unknown = b[criterion.field];
      const result: number = compareValues(aVal, bVal, criterion.direction, criterion.nulls);
      if (result !== 0) return result;
    }
    return 0;
  };
}

/** Compare two values with direction and null handling */
export function compareValues(
  a: unknown,
  b: unknown,
  direction: SortDirection,
  nulls: NullPosition
): number {
  const aIsNull: boolean = a === null || a === undefined;
  const bIsNull: boolean = b === null || b === undefined;

  if (aIsNull && bIsNull) return 0;
  if (aIsNull) return nulls === "first" ? -1 : 1;
  if (bIsNull) return nulls === "first" ? 1 : -1;

  let result: number = 0;
  if (typeof a === "string" && typeof b === "string") {
    result = a.localeCompare(b);
  } else if (typeof a === "number" && typeof b === "number") {
    result = a - b;
  } else if (a instanceof Date && b instanceof Date) {
    result = a.getTime() - b.getTime();
  } else if (typeof a === "boolean" && typeof b === "boolean") {
    result = (a ? 1 : 0) - (b ? 1 : 0);
  } else {
    result = String(a).localeCompare(String(b));
  }

  return direction === "desc" ? -result : result;
}

/** Parse sort query string (e.g., "name:asc,createdAt:desc") */
export function parseSortQuery(query: string): SortRequest[] {
  const requests: SortRequest[] = [];
  const parts: string[] = query.split(",").map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const segments: string[] = part.split(":");
    const field: string = segments[0]?.trim() ?? "";
    const dirStr: string = segments[1]?.trim()?.toLowerCase() ?? "asc";
    const direction: SortDirection = dirStr === "desc" ? "desc" : "asc";
    if (field.length > 0) {
      requests.push({ field, direction });
    }
  }
  return requests;
}

/** Validate sort requests against allowed fields */
export function validateSortRequests<T>(
  requests: readonly SortRequest[],
  allowedFields: ReadonlyArray<SortFieldMeta<T>>,
  maxCriteria: number = 5
): ValidatedSort<T> {
  const warnings: string[] = [];
  const criteria: SortCriterion<T>[] = [];

  const truncatedRequests: readonly SortRequest[] = requests.slice(0, maxCriteria);
  if (requests.length > maxCriteria) {
    warnings.push(`Sort criteria truncated to ${maxCriteria} maximum fields`);
  }

  for (let i = 0; i < truncatedRequests.length; i++) {
    const req: SortRequest = truncatedRequests[i];
    const fieldMeta: SortFieldMeta<T> | undefined = allowedFields.find(
      (f) => f.field === req.field
    );
    if (!fieldMeta) {
      warnings.push(`Sort field "${req.field}" is not recognized, skipping`);
      continue;
    }
    if (!fieldMeta.sortable) {
      warnings.push(`Sort field "${req.field}" is not sortable, skipping`);
      continue;
    }
    criteria.push({
      field: fieldMeta.field,
      direction: req.direction,
      nulls: "last",
      priority: i,
    });
  }

  return { criteria, warnings };
}

/** Stable sort implementation preserving insertion order for equal elements */
export function stableSort<T>(arr: readonly T[], compareFn: CompareFn<T>): T[] {
  const indexed: Array<{ value: T; index: number }> = arr.map((value, index) => ({
    value,
    index,
  }));
  indexed.sort((a, b) => {
    const result: number = compareFn(a.value, b.value);
    return result !== 0 ? result : a.index - b.index;
  });
  return indexed.map((entry) => entry.value);
}

/** Reverse a sort direction */
export function reverseDirection(direction: SortDirection): SortDirection {
  return direction === "asc" ? "desc" : "asc";
}

/** Create sort criteria from a simple field/direction map */
export function createSortCriteria<T extends Record<string, unknown>>(
  fields: ReadonlyArray<{ field: keyof T & string; direction: SortDirection }>
): SortCriterion<T>[] {
  return fields.map((f, index) => ({
    field: f.field,
    direction: f.direction,
    nulls: "last" as NullPosition,
    priority: index,
  }));
}
