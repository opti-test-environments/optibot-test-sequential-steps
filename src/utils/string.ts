/**
 * String manipulation and formatting utilities for data pipeline processing.
 */

/**
 * Converts a string to camelCase.
 * @param input - The input string (snake_case, kebab-case, or space-separated)
 * @returns The camelCase version of the string
 */
export function toCamelCase(input: string): string {
  return input
    .replace(/[-_\s]+(.)?/g, (_, char: string | undefined) =>
      char ? char.toUpperCase() : ""
    )
    .replace(/^[A-Z]/, (char) => char.toLowerCase());
}

/**
 * Converts a string to snake_case.
 * @param input - The input string
 * @returns The snake_case version
 */
export function toSnakeCase(input: string): string {
  return input
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/[-\s]+/g, "_")
    .toLowerCase();
}

/**
 * Converts a string to kebab-case.
 * @param input - The input string
 * @returns The kebab-case version
 */
export function toKebabCase(input: string): string {
  return input
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();
}

/**
 * Truncates a string to a maximum length, appending an ellipsis if truncated.
 * @param input - The string to truncate
 * @param maxLength - Maximum allowed length
 * @param suffix - The suffix to append when truncated
 * @returns The truncated string
 */
export function truncate(input: string, maxLength: number, suffix: string = "..."): string {
  if (input.length <= maxLength) return input;
  const truncatedLength = maxLength - suffix.length;
  if (truncatedLength <= 0) return suffix.slice(0, maxLength);
  return input.slice(0, truncatedLength) + suffix;
}

/**
 * Pads a string on both sides to center it within a given width.
 * @param input - The string to center
 * @param width - The total width
 * @param fillChar - The character to pad with
 * @returns The centered string
 */
export function centerPad(input: string, width: number, fillChar: string = " "): string {
  if (input.length >= width) return input;
  const totalPadding = width - input.length;
  const leftPad = Math.floor(totalPadding / 2);
  const rightPad = totalPadding - leftPad;
  return fillChar.repeat(leftPad) + input + fillChar.repeat(rightPad);
}

/**
 * Extracts all numeric values from a string.
 * @param input - The string to parse
 * @returns An array of extracted numbers
 */
export function extractNumbers(input: string): number[] {
  const matches = input.match(/-?\d+\.?\d*/g);
  if (!matches) return [];
  return matches.map(Number).filter((n) => !isNaN(n));
}

/**
 * Generates a slug from a string suitable for URLs.
 * @param input - The input string
 * @returns A URL-safe slug
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Counts occurrences of a substring within a string.
 * @param haystack - The string to search in
 * @param needle - The substring to count
 * @returns The number of occurrences
 */
export function countOccurrences(haystack: string, needle: string): number {
  if (needle.length === 0) return 0;
  let count = 0;
  let position = 0;
  while ((position = haystack.indexOf(needle, position)) !== -1) {
    count++;
    position += needle.length;
  }
  return count;
}
