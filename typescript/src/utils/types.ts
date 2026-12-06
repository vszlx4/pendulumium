/**
 * utils/types.ts - branded UUIDv7 type and its guards.
 *
 *   UUIDv7      - branded string type, zero runtime cost
 *   isUUIDv7(s) - type guard for a well-formed UUID v7
 *   asUUIDv7(s) - cast to UUIDv7, throws TypeError if invalid
 *
 * The same code python's emit_types() prints, exported directly.
 */

/** UUID v7 branded string type. Zero runtime overhead. */
export type UUIDv7 = string & { readonly __brand: "UUIDv7" };

const UUID_V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Return true if *s* is a well-formed UUID v7 string.
 *
 * @example
 *   isUUIDv7("019e2c01-6909-7583-800a-8afe60572a94") // true
 */
export function isUUIDv7(s: string): s is UUIDv7 {
  return UUID_V7_RE.test(s);
}

/**
 * Cast *s* to UUIDv7.
 *
 * @throws TypeError - if *s* is not a valid UUID v7.
 * @example
 *   const id: UUIDv7 = asUUIDv7(raw);
 */
export function asUUIDv7(s: string): UUIDv7 {
  if (!isUUIDv7(s)) {
    throw new TypeError(`Invalid UUID v7: "${s}"`);
  }
  return s;
}
