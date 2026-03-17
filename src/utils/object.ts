/**
 * Object manipulation utilities with deep operations and type safety.
 */

/** Represents a nested record structure */
export type NestedRecord = { [key: string]: unknown };

/**
 * Deeply merges two objects together.
 * @param target - The base object
 * @param source - The object to merge in
 * @returns A new deeply merged object
 */
export function deepMerge<T extends NestedRecord, U extends NestedRecord>(
  target: T,
  source: U
): T & U {
  const result = { ...target } as NestedRecord;
  for (const key of Object.keys(source)) {
    const targetVal = result[key];
    const sourceVal = source[key];
    if (
      targetVal &&
      typeof targetVal === "object" &&
      !Array.isArray(targetVal) &&
      sourceVal &&
      typeof sourceVal === "object" &&
      !Array.isArray(sourceVal)
    ) {
      result[key] = deepMerge(targetVal as NestedRecord, sourceVal as NestedRecord);
    } else {
      result[key] = sourceVal;
    }
  }
  return result as T & U;
}

/**
 * Creates a deep clone of an object.
 * @param obj - The object to clone
 * @returns A deep copy of the object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== "object") return obj;
  if (obj instanceof Date) return new Date(obj.getTime()) as unknown as T;
  if (Array.isArray(obj)) return obj.map((item) => deepClone(item)) as unknown as T;
  const cloned = {} as Record<string, unknown>;
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    cloned[key] = deepClone((obj as Record<string, unknown>)[key]);
  }
  return cloned as T;
}

/**
 * Picks specified keys from an object.
 * @param obj - The source object
 * @param keys - The keys to pick
 * @returns A new object with only the specified keys
 */
export function pick<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: readonly K[]
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    if (key in obj) {
      result[key] = obj[key];
    }
  }
  return result;
}

/**
 * Omits specified keys from an object.
 * @param obj - The source object
 * @param keys - The keys to omit
 * @returns A new object without the specified keys
 */
export function omit<T extends Record<string, unknown>, K extends keyof T>(
  obj: T,
  keys: readonly K[]
): Omit<T, K> {
  const result = { ...obj };
  for (const key of keys) {
    delete result[key];
  }
  return result as Omit<T, K>;
}

/**
 * Retrieves a nested value from an object using a dot-separated path.
 * @param obj - The source object
 * @param path - Dot-separated path string
 * @param defaultValue - Value to return if path not found
 * @returns The value at the path or the default
 */
export function getNestedValue(obj: NestedRecord, path: string, defaultValue?: unknown): unknown {
  const keys = path.split(".");
  let current: unknown = obj;
  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== "object") {
      return defaultValue;
    }
    current = (current as NestedRecord)[key];
  }
  return current === undefined ? defaultValue : current;
}

/**
 * Flattens a nested object into a single-level object with dot-notation keys.
 * @param obj - The nested object to flatten
 * @param prefix - The prefix for keys
 * @returns A flat object
 */
export function flattenObject(obj: NestedRecord, prefix: string = ""): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
      Object.assign(result, flattenObject(value as NestedRecord, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}
