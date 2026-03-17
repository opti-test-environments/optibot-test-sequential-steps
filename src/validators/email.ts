/**
 * Email validation with comprehensive checks and type predicates.
 */

/** Email validation result */
export interface EmailValidationResult {
  readonly valid: boolean;
  readonly normalized: string | null;
  readonly localPart: string | null;
  readonly domain: string | null;
  readonly errors: readonly string[];
}

/** Email validation options */
export interface EmailValidationOptions {
  readonly allowSubaddressing?: boolean;
  readonly allowIpDomain?: boolean;
  readonly maxLocalPartLength?: number;
  readonly maxDomainLength?: number;
  readonly blockedDomains?: readonly string[];
}

const DEFAULT_OPTIONS: EmailValidationOptions = {
  allowSubaddressing: true,
  allowIpDomain: false,
  maxLocalPartLength: 64,
  maxDomainLength: 253,
  blockedDomains: [],
};

/**
 * Type guard that checks if a string is a valid email format.
 * @param value - The value to check
 * @returns True if the value is a valid email address
 */
export function isValidEmail(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const result = validateEmail(value);
  return result.valid;
}

/**
 * Validates an email address with detailed results.
 * @param email - The email string to validate
 * @param options - Validation options
 * @returns Detailed validation result
 */
export function validateEmail(email: string, options?: EmailValidationOptions): EmailValidationResult {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const errors: string[] = [];

  const trimmed = email.trim().toLowerCase();
  if (trimmed.length === 0) {
    return { valid: false, normalized: null, localPart: null, domain: null, errors: ["Email is empty"] };
  }

  const atIndex = trimmed.lastIndexOf("@");
  if (atIndex === -1) {
    return { valid: false, normalized: null, localPart: null, domain: null, errors: ["Missing @ symbol"] };
  }
  if (atIndex === 0) {
    errors.push("Local part is empty");
  }

  const localPart = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);

  if (localPart.length > (opts.maxLocalPartLength ?? 64)) {
    errors.push(`Local part exceeds maximum length of ${opts.maxLocalPartLength}`);
  }

  if (domain.length === 0) {
    errors.push("Domain is empty");
  } else if (domain.length > (opts.maxDomainLength ?? 253)) {
    errors.push(`Domain exceeds maximum length of ${opts.maxDomainLength}`);
  }

  if (/^\./.test(localPart) || /\.$/.test(localPart)) {
    errors.push("Local part cannot start or end with a dot");
  }

  if (/\.\./.test(localPart)) {
    errors.push("Local part cannot contain consecutive dots");
  }

  if (!opts.allowSubaddressing && localPart.includes("+")) {
    errors.push("Subaddressing (+ sign) is not allowed");
  }

  if (domain.length > 0) {
    const isIpDomain = /^\[[\d.]+\]$/.test(domain);
    if (isIpDomain && !opts.allowIpDomain) {
      errors.push("IP address domains are not allowed");
    }

    if (!isIpDomain) {
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(domain)) {
        errors.push("Invalid domain format");
      }
      if (!domain.includes(".")) {
        errors.push("Domain must contain at least one dot");
      }
    }

    if (opts.blockedDomains && opts.blockedDomains.includes(domain)) {
      errors.push(`Domain "${domain}" is blocked`);
    }
  }

  return {
    valid: errors.length === 0,
    normalized: errors.length === 0 ? trimmed : null,
    localPart: localPart || null,
    domain: domain || null,
    errors,
  };
}

/**
 * Normalizes an email address (lowercase, trim).
 * @param email - The email to normalize
 * @returns The normalized email or null if invalid
 */
export function normalizeEmail(email: string): string | null {
  const result = validateEmail(email);
  return result.normalized;
}

/**
 * Extracts the domain from an email address.
 * @param email - The email address
 * @returns The domain part or null
 */
export function extractEmailDomain(email: string): string | null {
  const result = validateEmail(email);
  return result.domain;
}

/**
 * Checks if two emails are equivalent (same after normalization).
 */
export function emailsMatch(a: string, b: string): boolean {
  const normA = normalizeEmail(a);
  const normB = normalizeEmail(b);
  if (!normA || !normB) return false;
  return normA === normB;
}
