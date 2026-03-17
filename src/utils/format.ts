/**
 * Data formatting utilities for presentation and output generation.
 */

/** Options for number formatting */
export interface NumberFormatOptions {
  readonly decimals?: number;
  readonly thousandsSeparator?: string;
  readonly decimalSeparator?: string;
}

/**
 * Formats a number with thousands separators and decimal places.
 * @param value - The number to format
 * @param options - Formatting options
 * @returns The formatted number string
 */
export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  const { decimals = 2, thousandsSeparator = ",", decimalSeparator = "." } = options;
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split(".");
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator);
  if (decimals === 0) return formattedInt;
  return formattedInt + decimalSeparator + decPart;
}

/**
 * Formats bytes into a human-readable string.
 * @param bytes - The number of bytes
 * @param decimals - Number of decimal places
 * @returns A human-readable byte string
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const index = Math.min(i, sizes.length - 1);
  return parseFloat((bytes / Math.pow(k, index)).toFixed(decimals)) + " " + sizes[index];
}

/**
 * Formats a duration in milliseconds to a human-readable string.
 * @param ms - Duration in milliseconds
 * @returns A human-readable duration string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000) % 60;
  const minutes = Math.floor(ms / 60000) % 60;
  const hours = Math.floor(ms / 3600000);
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0) parts.push(`${seconds}s`);
  return parts.join(" ") || "0s";
}

/**
 * Formats a number as currency.
 * @param amount - The amount to format
 * @param currency - The currency code
 * @param locale - The locale for formatting
 * @returns The formatted currency string
 */
export function formatCurrency(amount: number, currency: string = "USD", locale: string = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(amount);
}

/**
 * Formats a percentage value.
 * @param value - The decimal value (0.5 = 50%)
 * @param decimals - Number of decimal places
 * @returns The formatted percentage string
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return (value * 100).toFixed(decimals) + "%";
}

/**
 * Converts a number to an ordinal string (1st, 2nd, 3rd, etc.).
 * @param n - The number to convert
 * @returns The ordinal string
 */
export function toOrdinal(n: number): string {
  const suffixes = ["th", "st", "nd", "rd"];
  const remainder = n % 100;
  const suffix = suffixes[(remainder - 20) % 10] || suffixes[remainder] || suffixes[0];
  return n + suffix;
}

/**
 * Pads a number with leading zeros.
 * @param value - The number to pad
 * @param width - The minimum width
 * @returns The zero-padded string
 */
export function zeroPad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}
