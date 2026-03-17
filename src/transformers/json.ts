/**
 * JSON transformation utilities with path-based operations and type mapping.
 */

/** JSON path expression (simplified) */
export type JsonPath = string;

/** Transform operation type */
export type JsonTransformOp =
  | { readonly type: "set"; readonly path: JsonPath; readonly value: unknown }
  | { readonly type: "delete"; readonly path: JsonPath }
  | { readonly type: "rename"; readonly from: JsonPath; readonly to: string }
  | { readonly type: "map"; readonly path: JsonPath; readonly fn: (value: unknown) => unknown };

/**
 * Gets a value from a nested JSON object using a dot-separated path.
 * @param obj - The source object
 * @param path - Dot-separated path
 * @returns The value at the path or undefined
 */
export function jsonGet(obj: unknown, path: JsonPath): unknown {
  const keys = path.split(".");
  let current: unknown = obj;
  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/**
 * Sets a value in a nested JSON object using a dot-separated path.
 * @param obj - The target object (will be mutated)
 * @param path - Dot-separated path
 * @param value - The value to set
 * @returns The modified object
 */
export function jsonSet<T extends Record<string, unknown>>(obj: T, path: JsonPath, value: unknown): T {
  const keys = path.split(".");
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!(key in current) || typeof current[key] !== "object" || current[key] === null) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }
  current[keys[keys.length - 1]] = value;
  return obj;
}

/**
 * Deletes a value from a nested object at a given path.
 */
export function jsonDelete(obj: Record<string, unknown>, path: JsonPath): boolean {
  const keys = path.split(".");
  let current: Record<string, unknown> = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!(key in current) || typeof current[key] !== "object" || current[key] === null) {
      return false;
    }
    current = current[key] as Record<string, unknown>;
  }
  const lastKey = keys[keys.length - 1];
  if (lastKey in current) {
    delete current[lastKey];
    return true;
  }
  return false;
}

/**
 * Applies a series of transform operations to a JSON object.
 * @param obj - The source object
 * @param ops - The transform operations to apply
 * @returns A new transformed object
 */
export function jsonTransform(obj: Record<string, unknown>, ops: readonly JsonTransformOp[]): Record<string, unknown> {
  const result = structuredClone(obj);
  for (const op of ops) {
    switch (op.type) {
      case "set":
        jsonSet(result, op.path, op.value);
        break;
      case "delete":
        jsonDelete(result, op.path);
        break;
      case "rename": {
        const value = jsonGet(result, op.from);
        if (value !== undefined) {
          jsonDelete(result, op.from);
          const parentPath = op.from.split(".").slice(0, -1).join(".");
          const newPath = parentPath ? `${parentPath}.${op.to}` : op.to;
          jsonSet(result, newPath, value);
        }
        break;
      }
      case "map": {
        const value = jsonGet(result, op.path);
        if (value !== undefined) {
          jsonSet(result, op.path, op.fn(value));
        }
        break;
      }
    }
  }
  return result;
}

/**
 * Flattens a nested JSON object into a single-level object.
 */
export function jsonFlatten(obj: Record<string, unknown>, prefix: string = ""): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(result, jsonFlatten(value as Record<string, unknown>, fullKey));
    } else {
      result[fullKey] = value;
    }
  }
  return result;
}

/**
 * Unflattens a dot-notated object back into a nested structure.
 */
export function jsonUnflatten(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    jsonSet(result, key, value);
  }
  return result;
}

/**
 * Maps all leaf values in a JSON object through a transform function.
 */
export function jsonMapValues(
  obj: Record<string, unknown>,
  fn: (value: unknown, path: string) => unknown,
  prefix: string = ""
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      result[key] = jsonMapValues(value as Record<string, unknown>, fn, fullPath);
    } else {
      result[key] = fn(value, fullPath);
    }
  }
  return result;
}
