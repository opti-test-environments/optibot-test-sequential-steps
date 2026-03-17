/**
 * Data conversion utilities for transforming between common formats and units.
 */

/** Temperature units */
export type TemperatureUnit = "celsius" | "fahrenheit" | "kelvin";

/** Length units */
export type LengthUnit = "meters" | "feet" | "inches" | "centimeters" | "kilometers" | "miles";

/**
 * Converts temperature between units.
 * @param value - The temperature value
 * @param from - Source unit
 * @param to - Target unit
 * @returns The converted temperature
 */
export function convertTemperature(value: number, from: TemperatureUnit, to: TemperatureUnit): number {
  if (from === to) return value;
  let celsius: number;
  switch (from) {
    case "celsius": celsius = value; break;
    case "fahrenheit": celsius = (value - 32) * (5 / 9); break;
    case "kelvin": celsius = value - 273.15; break;
  }
  switch (to) {
    case "celsius": return celsius;
    case "fahrenheit": return celsius * (9 / 5) + 32;
    case "kelvin": return celsius + 273.15;
  }
}

/**
 * Converts length between units.
 * @param value - The length value
 * @param from - Source unit
 * @param to - Target unit
 * @returns The converted length
 */
export function convertLength(value: number, from: LengthUnit, to: LengthUnit): number {
  const toMeters: Record<LengthUnit, number> = {
    meters: 1,
    feet: 0.3048,
    inches: 0.0254,
    centimeters: 0.01,
    kilometers: 1000,
    miles: 1609.344,
  };
  const meters = value * toMeters[from];
  return meters / toMeters[to];
}

/**
 * Converts a hex color string to RGB values.
 * @param hex - The hex color string (e.g., "#ff0000")
 * @returns An object with r, g, b values
 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!match) return null;
  return {
    r: parseInt(match[1], 16),
    g: parseInt(match[2], 16),
    b: parseInt(match[3], 16),
  };
}

/**
 * Converts RGB values to a hex color string.
 * @param r - Red component (0-255)
 * @param g - Green component (0-255)
 * @param b - Blue component (0-255)
 * @returns The hex color string
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number): string => {
    const clamped = Math.max(0, Math.min(255, Math.round(n)));
    return clamped.toString(16).padStart(2, "0");
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Converts a string to its byte representation in a specified encoding.
 * @param input - The string to convert
 * @param encoding - The target encoding
 * @returns The byte length
 */
export function stringByteLength(input: string, encoding: BufferEncoding = "utf8"): number {
  return Buffer.byteLength(input, encoding);
}

/**
 * Converts a numeric value between different number bases.
 * @param value - The string representation of the number
 * @param fromBase - Source base (2-36)
 * @param toBase - Target base (2-36)
 * @returns The string representation in the target base
 */
export function convertBase(value: string, fromBase: number, toBase: number): string {
  if (fromBase < 2 || fromBase > 36 || toBase < 2 || toBase > 36) {
    throw new RangeError("Base must be between 2 and 36");
  }
  const decimal = parseInt(value, fromBase);
  if (isNaN(decimal)) throw new Error(`Invalid number "${value}" for base ${fromBase}`);
  return decimal.toString(toBase);
}

/**
 * Converts milliseconds to a structured time object.
 * @param ms - The duration in milliseconds
 * @returns An object with hours, minutes, seconds, milliseconds
 */
export function msToTime(ms: number): { hours: number; minutes: number; seconds: number; milliseconds: number } {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const milliseconds = ms % 1000;
  return { hours, minutes, seconds, milliseconds };
}
