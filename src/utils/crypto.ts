/**
 * Cryptographic and hashing utilities for data pipeline processing.
 * Uses only built-in Node.js crypto module.
 */

import { createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Generates a SHA-256 hash of the input string.
 * @param input - The string to hash
 * @returns The hex-encoded SHA-256 hash
 */
export function sha256(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Generates an MD5 hash of the input string.
 * @param input - The string to hash
 * @returns The hex-encoded MD5 hash
 */
export function md5(input: string): string {
  return createHash("md5").update(input, "utf8").digest("hex");
}

/**
 * Generates a cryptographically secure random string of specified length.
 * @param length - The desired length of the random string
 * @returns A hex-encoded random string
 */
export function generateRandomHex(length: number): string {
  if (length <= 0) throw new RangeError("Length must be positive");
  const byteCount = Math.ceil(length / 2);
  return randomBytes(byteCount).toString("hex").slice(0, length);
}

/**
 * Creates an HMAC-SHA256 signature for a message.
 * @param message - The message to sign
 * @param secret - The secret key
 * @returns The hex-encoded HMAC signature
 */
export function hmacSha256(message: string, secret: string): string {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

/**
 * Compares two hash strings in constant time to prevent timing attacks.
 * @param hashA - First hash string
 * @param hashB - Second hash string
 * @returns True if the hashes are equal
 */
export function safeCompare(hashA: string, hashB: string): boolean {
  if (hashA.length !== hashB.length) return false;
  const bufA = Buffer.from(hashA, "utf8");
  const bufB = Buffer.from(hashB, "utf8");
  return timingSafeEqual(bufA, bufB);
}

/**
 * Generates a UUID v4 using cryptographically secure random bytes.
 * @returns A UUID v4 string
 */
export function generateUuidV4(): string {
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

/**
 * Hashes an object by serializing it to JSON and computing SHA-256.
 * @param obj - The object to hash
 * @returns The hex-encoded SHA-256 hash of the JSON representation
 */
export function hashObject(obj: Record<string, unknown>): string {
  const keys = Object.keys(obj).sort();
  const sorted: Record<string, unknown> = {};
  for (const key of keys) {
    sorted[key] = obj[key];
  }
  return sha256(JSON.stringify(sorted));
}

/**
 * Encodes a string to base64.
 * @param input - The string to encode
 * @returns The base64-encoded string
 */
export function toBase64(input: string): string {
  return Buffer.from(input, "utf8").toString("base64");
}
