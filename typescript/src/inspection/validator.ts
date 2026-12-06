/**
 * inspection/validator.ts - format and version validation.
 *
 *   isValid(uuid) - check 8-4-4-4-12 format (any version)
 *   isV7(uuid)    - check format + version nibble + variant bits
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Return true if *uuid* is a well-formed UUID string (any version).
 *
 * @example
 *   isValid("019e2c01-6909-7583-800a-8afe60572a94"); // true
 *   isValid("not-a-uuid");                           // false
 */
export function isValid(uuid: string): boolean {
  return UUID_RE.test(uuid);
}

/**
 * Return true if *uuid* is a well-formed UUID v7 (version 7, variant 0b10).
 *
 * @example
 *   isV7("019e2c01-6909-7583-800a-8afe60572a94"); // true
 *   isV7("550e8400-e29b-41d4-a716-446655440000"); // false, v4
 */
export function isV7(uuid: string): boolean {
  if (!isValid(uuid)) return false;
  // hyphenated positions of the 13th and 17th hex characters
  const version = parseInt(uuid.charAt(14), 16);
  const variant = parseInt(uuid.charAt(19), 16);
  return version === 7 && variant >> 2 === 0b10;
}
