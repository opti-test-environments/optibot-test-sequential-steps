/**
 * CSV transformation utilities for data pipeline processing.
 */

/** CSV serialization options */
export interface CsvOptions {
  readonly delimiter?: string;
  readonly quoteChar?: string;
  readonly escapeChar?: string;
  readonly includeHeader?: boolean;
  readonly lineEnding?: string;
  readonly nullValue?: string;
}

/** A parsed CSV row as a record */
export type CsvRow = Record<string, string>;

const DEFAULT_OPTIONS: CsvOptions = {
  delimiter: ",",
  quoteChar: '"',
  escapeChar: '"',
  includeHeader: true,
  lineEnding: "\n",
  nullValue: "",
};

/**
 * Parses a CSV string into an array of row objects.
 * @param input - The CSV string to parse
 * @param options - CSV parsing options
 * @returns An array of row records
 */
export function parseCsv(input: string, options?: CsvOptions): CsvRow[] {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const lines = input.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  const headers = splitCsvLine(lines[0], opts);
  const rows: CsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCsvLine(lines[i], opts);
    const row: CsvRow = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = j < values.length ? values[j] : opts.nullValue!;
    }
    rows.push(row);
  }

  return rows;
}

/**
 * Serializes an array of objects to a CSV string.
 * @param data - The data to serialize
 * @param columns - Optional column order
 * @param options - CSV options
 * @returns The CSV string
 */
export function toCsv<T extends Record<string, unknown>>(
  data: readonly T[],
  columns?: readonly string[],
  options?: CsvOptions
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  if (data.length === 0) return "";

  const headers = columns ?? Object.keys(data[0]);
  const lines: string[] = [];

  if (opts.includeHeader) {
    lines.push(headers.map((h) => escapeField(h, opts)).join(opts.delimiter));
  }

  for (const row of data) {
    const values = headers.map((header) => {
      const value = row[header];
      if (value === null || value === undefined) return opts.nullValue!;
      return escapeField(String(value), opts);
    });
    lines.push(values.join(opts.delimiter));
  }

  return lines.join(opts.lineEnding);
}

/**
 * Transforms CSV data by applying a mapping function to each row.
 * @param rows - The input rows
 * @param transformFn - The transformation function
 * @returns Transformed rows
 */
export function transformCsvRows<TOut extends Record<string, string>>(
  rows: readonly CsvRow[],
  transformFn: (row: CsvRow, index: number) => TOut
): TOut[] {
  return rows.map((row, index) => transformFn(row, index));
}

/**
 * Filters CSV rows based on a predicate.
 */
export function filterCsvRows(rows: readonly CsvRow[], predicate: (row: CsvRow) => boolean): CsvRow[] {
  return rows.filter(predicate);
}

/**
 * Extracts specific columns from CSV rows.
 */
export function selectColumns(rows: readonly CsvRow[], columns: readonly string[]): CsvRow[] {
  return rows.map((row) => {
    const selected: CsvRow = {};
    for (const col of columns) {
      if (col in row) {
        selected[col] = row[col];
      }
    }
    return selected;
  });
}

function splitCsvLine(line: string, opts: CsvOptions): string[] {
  const delimiter = opts.delimiter!;
  const quoteChar = opts.quoteChar!;
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === quoteChar && line[i + 1] === quoteChar) {
        current += quoteChar;
        i++;
      } else if (char === quoteChar) {
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === quoteChar) {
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

function escapeField(value: string, opts: CsvOptions): string {
  const delimiter = opts.delimiter!;
  const quoteChar = opts.quoteChar!;
  if (value.includes(delimiter) || value.includes(quoteChar) || value.includes("\n")) {
    const escaped = value.replace(new RegExp(quoteChar.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), quoteChar + quoteChar);
    return quoteChar + escaped + quoteChar;
  }
  return value;
}
