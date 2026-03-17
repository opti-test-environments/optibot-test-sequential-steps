/**
 * Date manipulation and formatting utilities for data pipeline processing.
 */

/** Supported date format patterns */
export type DateFormatPattern = "YYYY-MM-DD" | "MM/DD/YYYY" | "DD.MM.YYYY" | "ISO" | "UNIX";

/**
 * Formats a Date object according to a pattern.
 * @param date - The date to format
 * @param pattern - The format pattern to use
 * @returns The formatted date string
 */
export function formatDate(date: Date, pattern: DateFormatPattern): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  switch (pattern) {
    case "YYYY-MM-DD":
      return `${year}-${month}-${day}`;
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    case "DD.MM.YYYY":
      return `${day}.${month}.${year}`;
    case "ISO":
      return date.toISOString();
    case "UNIX":
      return String(Math.floor(date.getTime() / 1000));
  }
}

/**
 * Adds a specified number of days to a date.
 * @param date - The starting date
 * @param days - Number of days to add (can be negative)
 * @returns A new Date with the days added
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Calculates the difference in days between two dates.
 * @param start - The start date
 * @param end - The end date
 * @returns The number of days between the dates
 */
export function diffInDays(start: Date, end: Date): number {
  const msPerDay = 86400000;
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.floor((endUtc - startUtc) / msPerDay);
}

/**
 * Checks if a given year is a leap year.
 * @param year - The year to check
 * @returns True if the year is a leap year
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Returns the number of days in a given month of a given year.
 * @param year - The year
 * @param month - The month (1-12)
 * @returns The number of days in that month
 */
export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) throw new RangeError("Month must be between 1 and 12");
  return new Date(year, month, 0).getDate();
}

/**
 * Checks whether a date falls on a weekend (Saturday or Sunday).
 * @param date - The date to check
 * @returns True if the date is a weekend
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Parses a date string in multiple common formats.
 * @param input - The date string to parse
 * @returns A Date object, or null if parsing fails
 */
export function parseDate(input: string): Date | null {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(input);
  if (isoMatch) {
    const d = new Date(input);
    return isNaN(d.getTime()) ? null : d;
  }
  const usMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input);
  if (usMatch) {
    const d = new Date(Number(usMatch[3]), Number(usMatch[1]) - 1, Number(usMatch[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  const euMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(input);
  if (euMatch) {
    const d = new Date(Number(euMatch[3]), Number(euMatch[2]) - 1, Number(euMatch[1]));
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Returns the start of the day (midnight) for a given date.
 * @param date - The input date
 * @returns A new Date set to midnight
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}
