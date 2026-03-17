/**
 * Parsing utilities for converting raw data into structured types.
 */

/** Result of a parse operation that may fail */
export type ParseResult<T> =
  | { readonly success: true; readonly value: T }
  | { readonly success: false; readonly error: string };

/**
 * Safely parses a JSON string with type checking.
 * @param input - The JSON string to parse
 * @returns A ParseResult containing the parsed value or an error
 */
export function safeJsonParse<T = unknown>(input: string): ParseResult<T> {
  try {
    const value = JSON.parse(input) as T;
    return { success: true, value };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown parse error";
    return { success: false, error: message };
  }
}

/**
 * Parses a string to an integer with validation.
 * @param input - The string to parse
 * @param radix - The radix for parsing
 * @returns A ParseResult with the integer or an error
 */
export function parseInteger(input: string, radix: number = 10): ParseResult<number> {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { success: false, error: "Empty input" };
  }
  const value = parseInt(trimmed, radix);
  if (isNaN(value)) {
    return { success: false, error: `Cannot parse "${trimmed}" as integer` };
  }
  if (String(value) !== trimmed && radix === 10) {
    return { success: false, error: `Input "${trimmed}" is not a pure integer` };
  }
  return { success: true, value };
}

/**
 * Parses a string to a floating-point number with validation.
 * @param input - The string to parse
 * @returns A ParseResult with the float or an error
 */
export function parseFloat_(input: string): ParseResult<number> {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { success: false, error: "Empty input" };
  }
  const value = parseFloat(trimmed);
  if (isNaN(value)) {
    return { success: false, error: `Cannot parse "${trimmed}" as float` };
  }
  return { success: true, value };
}

/**
 * Parses a boolean string (true/false, yes/no, 1/0).
 * @param input - The string to parse
 * @returns A ParseResult with the boolean or an error
 */
export function parseBoolean(input: string): ParseResult<boolean> {
  const normalized = input.trim().toLowerCase();
  const truthyValues = new Set(["true", "yes", "1", "on"]);
  const falsyValues = new Set(["false", "no", "0", "off"]);
  if (truthyValues.has(normalized)) return { success: true, value: true };
  if (falsyValues.has(normalized)) return { success: true, value: false };
  return { success: false, error: `Cannot parse "${input}" as boolean` };
}

/**
 * Parses a CSV line into an array of strings, handling quoted fields.
 * @param line - The CSV line to parse
 * @param delimiter - The field delimiter
 * @returns An array of field values
 */
export function parseCsvLine(line: string, delimiter: string = ","): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        fields.push(current);
        current = "";
      } else {
        current += char;
      }
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Parses a query string into a key-value record.
 * @param queryString - The query string (with or without leading ?)
 * @returns A record of key-value pairs
 */
export function parseQueryString(queryString: string): Record<string, string> {
  const cleaned = queryString.startsWith("?") ? queryString.slice(1) : queryString;
  if (cleaned.length === 0) return {};
  const result: Record<string, string> = {};
  for (const pair of cleaned.split("&")) {
    const [key, ...rest] = pair.split("=");
    const value = rest.join("=");
    result[decodeURIComponent(key)] = decodeURIComponent(value || "");
  }
  return result;
}
