/**
 * URL validation and parsing utilities with type-safe results.
 */

/** Parsed URL components */
export interface ParsedUrl {
  readonly protocol: string;
  readonly hostname: string;
  readonly port: number | null;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
  readonly origin: string;
}

/** URL validation result */
export interface UrlValidationResult {
  readonly valid: boolean;
  readonly parsed: ParsedUrl | null;
  readonly errors: readonly string[];
}

/** URL validation options */
export interface UrlValidationOptions {
  readonly requireHttps?: boolean;
  readonly allowedProtocols?: readonly string[];
  readonly allowedHosts?: readonly string[];
  readonly blockedHosts?: readonly string[];
  readonly maxLength?: number;
  readonly requirePath?: boolean;
}

/**
 * Type guard that checks if a value is a valid URL.
 * @param value - The value to check
 * @returns True if the value is a valid URL
 */
export function isValidUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const result = validateUrl(value);
  return result.valid;
}

/**
 * Validates a URL with detailed results and options.
 * @param input - The URL string to validate
 * @param options - Validation options
 * @returns Detailed validation result
 */
export function validateUrl(input: string, options: UrlValidationOptions = {}): UrlValidationResult {
  const errors: string[] = [];

  if (input.trim().length === 0) {
    return { valid: false, parsed: null, errors: ["URL is empty"] };
  }

  if (options.maxLength && input.length > options.maxLength) {
    errors.push(`URL exceeds maximum length of ${options.maxLength}`);
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return { valid: false, parsed: null, errors: ["Invalid URL format"] };
  }

  const protocol = url.protocol.replace(":", "");

  if (options.requireHttps && protocol !== "https") {
    errors.push("URL must use HTTPS protocol");
  }

  if (options.allowedProtocols && !options.allowedProtocols.includes(protocol)) {
    errors.push(`Protocol "${protocol}" is not allowed`);
  }

  if (options.allowedHosts && !options.allowedHosts.includes(url.hostname)) {
    errors.push(`Host "${url.hostname}" is not allowed`);
  }

  if (options.blockedHosts && options.blockedHosts.includes(url.hostname)) {
    errors.push(`Host "${url.hostname}" is blocked`);
  }

  if (options.requirePath && (url.pathname === "/" || url.pathname === "")) {
    errors.push("URL must include a path");
  }

  const parsed: ParsedUrl = {
    protocol,
    hostname: url.hostname,
    port: url.port ? parseInt(url.port) : null,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    origin: url.origin,
  };

  return { valid: errors.length === 0, parsed: errors.length === 0 ? parsed : null, errors };
}

/**
 * Extracts the domain from a URL string.
 * @param input - The URL string
 * @returns The domain or null
 */
export function extractDomain(input: string): string | null {
  try {
    const url = new URL(input);
    return url.hostname;
  } catch {
    return null;
  }
}

/**
 * Joins a base URL with path segments safely.
 * @param base - The base URL
 * @param segments - Path segments to append
 * @returns The joined URL string
 */
export function joinUrl(base: string, ...segments: string[]): string {
  let result = base.replace(/\/+$/, "");
  for (const segment of segments) {
    const cleaned = segment.replace(/^\/+|\/+$/g, "");
    if (cleaned.length > 0) {
      result += "/" + cleaned;
    }
  }
  return result;
}

/**
 * Checks if a URL is a relative URL (no protocol).
 */
export function isRelativeUrl(input: string): boolean {
  return !input.includes("://") && !input.startsWith("//");
}

/**
 * Normalizes a URL by removing default ports, trailing slashes, etc.
 */
export function normalizeUrl(input: string): string | null {
  try {
    const url = new URL(input);
    let result = `${url.protocol}//${url.hostname}`;
    if (url.port) result += `:${url.port}`;
    result += url.pathname.replace(/\/+$/, "") || "/";
    if (url.search) result += url.search;
    return result;
  } catch {
    return null;
  }
}
