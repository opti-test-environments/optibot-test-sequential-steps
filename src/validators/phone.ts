/**
 * Phone number validation and formatting utilities.
 */

/** Supported phone number format */
export type PhoneFormat = "e164" | "national" | "international" | "raw";

/** Phone validation result */
export interface PhoneValidationResult {
  readonly valid: boolean;
  readonly formatted: string | null;
  readonly countryCode: string | null;
  readonly nationalNumber: string | null;
  readonly errors: readonly string[];
}

/** Country phone code configuration */
export interface CountryPhoneConfig {
  readonly code: string;
  readonly prefix: string;
  readonly minDigits: number;
  readonly maxDigits: number;
}

const COUNTRY_CONFIGS: readonly CountryPhoneConfig[] = [
  { code: "US", prefix: "+1", minDigits: 10, maxDigits: 10 },
  { code: "GB", prefix: "+44", minDigits: 10, maxDigits: 10 },
  { code: "DE", prefix: "+49", minDigits: 10, maxDigits: 12 },
  { code: "FR", prefix: "+33", minDigits: 9, maxDigits: 9 },
  { code: "JP", prefix: "+81", minDigits: 10, maxDigits: 11 },
  { code: "AU", prefix: "+61", minDigits: 9, maxDigits: 9 },
  { code: "IL", prefix: "+972", minDigits: 9, maxDigits: 9 },
];

/**
 * Strips all non-digit characters except leading +.
 * @param phone - The raw phone string
 * @returns Cleaned phone string
 */
export function stripPhoneFormatting(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith("+")) {
    return "+" + trimmed.slice(1).replace(/\D/g, "");
  }
  return trimmed.replace(/\D/g, "");
}

/**
 * Type guard that checks if a value is a valid phone number.
 * @param value - The value to check
 * @returns True if the value appears to be a valid phone number
 */
export function isValidPhone(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const result = validatePhone(value);
  return result.valid;
}

/**
 * Validates a phone number with detailed results.
 * @param phone - The phone number to validate
 * @param expectedCountry - Optional expected country code
 * @returns Detailed validation result
 */
export function validatePhone(phone: string, expectedCountry?: string): PhoneValidationResult {
  const errors: string[] = [];
  const stripped = stripPhoneFormatting(phone);

  if (stripped.length === 0) {
    return { valid: false, formatted: null, countryCode: null, nationalNumber: null, errors: ["Phone number is empty"] };
  }

  const digitsOnly = stripped.replace("+", "");
  if (digitsOnly.length < 7) {
    errors.push("Phone number is too short");
  }
  if (digitsOnly.length > 15) {
    errors.push("Phone number is too long");
  }

  let matchedCountry: CountryPhoneConfig | null = null;
  if (stripped.startsWith("+")) {
    for (const config of COUNTRY_CONFIGS) {
      if (stripped.startsWith(config.prefix)) {
        matchedCountry = config;
        break;
      }
    }
  }

  if (expectedCountry) {
    const expected = COUNTRY_CONFIGS.find((c) => c.code === expectedCountry);
    if (expected && matchedCountry && matchedCountry.code !== expectedCountry) {
      errors.push(`Expected country ${expectedCountry} but detected ${matchedCountry.code}`);
    }
  }

  let nationalNumber: string | null = null;
  if (matchedCountry) {
    nationalNumber = stripped.slice(matchedCountry.prefix.length);
    if (nationalNumber.length < matchedCountry.minDigits) {
      errors.push(`Too few digits for ${matchedCountry.code} number`);
    }
    if (nationalNumber.length > matchedCountry.maxDigits) {
      errors.push(`Too many digits for ${matchedCountry.code} number`);
    }
  }

  const formatted = errors.length === 0 ? stripped : null;

  return {
    valid: errors.length === 0,
    formatted,
    countryCode: matchedCountry?.code ?? null,
    nationalNumber,
    errors,
  };
}

/**
 * Formats a phone number in E.164 format.
 * @param phone - The phone number to format
 * @returns The E.164 formatted number or null
 */
export function formatE164(phone: string): string | null {
  const result = validatePhone(phone);
  if (!result.valid || !result.formatted) return null;
  return result.formatted.startsWith("+") ? result.formatted : null;
}

/**
 * Detects the country of a phone number.
 */
export function detectCountry(phone: string): string | null {
  const result = validatePhone(phone);
  return result.countryCode;
}
