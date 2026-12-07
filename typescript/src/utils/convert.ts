/**
 * utils/convert.ts - format conversions for UUID strings.
 *
 *   toHex(uuid)       - 32-char hex string, no hyphens
 *   toInt(uuid)       - 128-bit bigint
 *   toBytes(uuid)     - 16 bytes, big-endian
 *   fromInt(value)    - bigint to UUID string
 *   fromBytes(data)   - 16 bytes to UUID string
 *
 * Conversions only need a well-formed UUID, any version.
 */

import { InvalidUUIDError } from "../core/exceptions.ts";
import { formatHex } from "../core/generator.ts";
import { isValid } from "../inspection/validator.ts";

function clean(uuid: string): string {
  if (!isValid(uuid)) {
    throw new InvalidUUIDError(uuid, "does not match 8-4-4-4-12 UUID format");
  }
  return uuid.replaceAll("-", "").toLowerCase();
}

/**
 * Return the UUID as a 32-character hex string without hyphens.
 *
 * @throws InvalidUUIDError - if the string is not a well-formed UUID.
 * @example
 *   toHex("019e2c01-6909-7583-800a-8afe60572a94"); // "019e2c0169097583800a8afe60572a94"
 */
export function toHex(uuid: string): string {
  return clean(uuid);
}

/**
 * Return the UUID as a 128-bit bigint.
 *
 * @throws InvalidUUIDError - if the string is not a well-formed UUID.
 */
export function toInt(uuid: string): bigint {
  return BigInt(`0x${clean(uuid)}`);
}

/**
 * Return the UUID as 16 bytes, big-endian.
 *
 * @throws InvalidUUIDError - if the string is not a well-formed UUID.
 */
export function toBytes(uuid: string): Uint8Array {
  const h   = clean(uuid);
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/**
 * Convert a 128-bit bigint to a UUID string.
 *
 * @param formatted - true (default) hyphenated, false raw 32-char hex.
 * @throws RangeError - if value is outside 0 to 2^128 - 1.
 * @example
 *   fromInt(toInt(id)) === id; // true
 */
export function fromInt(value: bigint, { formatted = true }: { formatted?: boolean } = {}): string {
  if (value < 0n || value >= 1n << 128n) {
    throw new RangeError(`Value ${value.toString()} is out of 128-bit range.`);
  }
  return formatHex(value, formatted);
}

/**
 * Convert 16 bytes (big-endian) to a UUID string.
 *
 * @param formatted - true (default) hyphenated, false raw 32-char hex.
 * @throws RangeError - if data is not exactly 16 bytes.
 */
export function fromBytes(data: Uint8Array, { formatted = true }: { formatted?: boolean } = {}): string {
  if (data.length !== 16) {
    throw new RangeError(`Expected 16 bytes, got ${String(data.length)}.`);
  }
  let value = 0n;
  for (const byte of data) value = (value << 8n) | BigInt(byte);
  return formatHex(value, formatted);
}
