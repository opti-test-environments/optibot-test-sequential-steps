/**
 * Schema validation with type-safe definitions and complex type predicates.
 */

/** Primitive schema types */
export type SchemaType = "string" | "number" | "boolean" | "object" | "array" | "null";

/** Schema rule definition */
export interface SchemaRule {
  readonly type: SchemaType | SchemaType[];
  readonly required?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly min?: number;
  readonly max?: number;
  readonly pattern?: string;
  readonly items?: SchemaRule;
  readonly properties?: Record<string, SchemaRule>;
  readonly enum?: readonly unknown[];
}

/** Schema validation error */
export interface SchemaError {
  readonly path: string;
  readonly message: string;
  readonly expectedType: string;
  readonly actualType: string;
}

/**
 * Type guard to check if a value matches a schema type.
 */
export function isSchemaType(value: unknown, type: SchemaType): boolean {
  switch (type) {
    case "string": return typeof value === "string";
    case "number": return typeof value === "number" && !isNaN(value);
    case "boolean": return typeof value === "boolean";
    case "object": return typeof value === "object" && value !== null && !Array.isArray(value);
    case "array": return Array.isArray(value);
    case "null": return value === null;
  }
}

/**
 * Gets the schema type name for a value.
 */
export function getTypeName(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

/**
 * Validates a value against a schema rule.
 * @param value - The value to validate
 * @param rule - The schema rule to validate against
 * @param path - The current property path for error reporting
 * @returns An array of validation errors
 */
export function validateSchema(value: unknown, rule: SchemaRule, path: string = "$"): SchemaError[] {
  const errors: SchemaError[] = [];
  const types = Array.isArray(rule.type) ? rule.type : [rule.type];
  const matchesAnyType = types.some((t) => isSchemaType(value, t));

  if (!matchesAnyType) {
    errors.push({
      path,
      message: `Expected type ${types.join(" | ")} but got ${getTypeName(value)}`,
      expectedType: types.join(" | "),
      actualType: getTypeName(value),
    });
    return errors;
  }

  if (typeof value === "string") {
    if (rule.minLength !== undefined && value.length < rule.minLength) {
      errors.push({ path, message: `String length ${value.length} is less than minimum ${rule.minLength}`, expectedType: "string", actualType: "string" });
    }
    if (rule.maxLength !== undefined && value.length > rule.maxLength) {
      errors.push({ path, message: `String length ${value.length} exceeds maximum ${rule.maxLength}`, expectedType: "string", actualType: "string" });
    }
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
      errors.push({ path, message: `String does not match pattern ${rule.pattern}`, expectedType: "string", actualType: "string" });
    }
  }

  if (typeof value === "number") {
    if (rule.min !== undefined && value < rule.min) {
      errors.push({ path, message: `Number ${value} is less than minimum ${rule.min}`, expectedType: "number", actualType: "number" });
    }
    if (rule.max !== undefined && value > rule.max) {
      errors.push({ path, message: `Number ${value} exceeds maximum ${rule.max}`, expectedType: "number", actualType: "number" });
    }
  }

  if (rule.enum && !rule.enum.includes(value)) {
    errors.push({ path, message: `Value is not one of the allowed values`, expectedType: types.join(" | "), actualType: getTypeName(value) });
  }

  if (Array.isArray(value) && rule.items) {
    for (let i = 0; i < value.length; i++) {
      errors.push(...validateSchema(value[i], rule.items, `${path}[${i}]`));
    }
  }

  if (typeof value === "object" && value !== null && !Array.isArray(value) && rule.properties) {
    const obj = value as Record<string, unknown>;
    for (const [key, propRule] of Object.entries(rule.properties)) {
      if (propRule.required && !(key in obj)) {
        errors.push({ path: `${path}.${key}`, message: `Required property "${key}" is missing`, expectedType: String(propRule.type), actualType: "undefined" });
      } else if (key in obj) {
        errors.push(...validateSchema(obj[key], propRule, `${path}.${key}`));
      }
    }
  }

  return errors;
}

/**
 * Checks if a value is a valid non-empty string.
 */
export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Checks if a value is a finite number.
 */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && isFinite(value);
}
