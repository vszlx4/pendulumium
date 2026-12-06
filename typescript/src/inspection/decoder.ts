/**
 * inspection/decoder.ts - parse a UUID v7 back into its fields.
 *
 *   decode(uuid)   - parse all fields from a UUID v7 string
 *   toDate(uuid)   - creation time as a Date
 *   toUnixMs(uuid) - creation time as Unix milliseconds
 *
 * Mirrors the bit layout in spec/README.md.
 */

import { InvalidUUIDError } from "../core/exceptions.ts";
import { formatHex } from "../core/generator.ts";
import { isV7, isValid } from "./validator.ts";

/** Every field of a decoded UUID v7. */
export interface DecodedUUID {
  /** normalized hyphenated string, lowercase */
  uuid: string;
  /** 128-bit value */
  uuidInt: bigint;
  /** Unix milliseconds */
  timestampMs: number;
  /** approximate Unix nanoseconds */
  timestampNs: bigint;
  /** creation time */
  date: Date;
  version: 7;
  variant: "0b10 (RFC 9562)";
  /** 12-bit sub-ms bucket (0-4095) */
  subMs: number;
  /** approximate nanoseconds inside the millisecond */
  subMsNs: number;
  /** 14-bit sequence (0-16383) */
  sequence: number;
  /** 16-bit node ID */
  nodeId: number;
  /** 32-bit random field */
  entropy: number;
}

/** Parse *uuid* to a bigint, throwing InvalidUUIDError unless it is a UUID v7. */
export function parseV7(uuid: string): bigint {
  if (!isValid(uuid)) {
    throw new InvalidUUIDError(uuid, "does not match 8-4-4-4-12 UUID format");
  }
  if (!isV7(uuid)) {
    throw new InvalidUUIDError(uuid, `version nibble is ${uuid.charAt(14)}, expected 7`);
  }
  return BigInt(`0x${uuid.replaceAll("-", "")}`);
}

/**
 * Parse a UUID v7 string into all of its fields.
 *
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 * @example
 *   decode("019e2c01-6909-7583-800a-8afe60572a94").timestampMs; // 1778854750473
 */
export function decode(uuid: string): DecodedUUID {
  const value = parseV7(uuid);

  const ms      = Number((value >> 80n) & 0xffff_ffff_ffffn); // [127:80]
  const subMs   = Number((value >> 64n) & 0xfffn);           // [75:64]
  const seq     = Number((value >> 48n) & 0x3fffn);          // [61:48]
  const node    = Number((value >> 32n) & 0xffffn);          // [47:32]
  const entropy = Number(value & 0xffff_ffffn);              // [31:0]

  // reverse the generator's scaling: (nsRem * 0xFFF) // 999_999
  const subMsNs = Math.floor((subMs * 999_999) / 0xfff);

  return {
    uuid:        formatHex(value),
    uuidInt:     value,
    timestampMs: ms,
    timestampNs: BigInt(ms) * 1_000_000n + BigInt(subMsNs),
    date:        new Date(ms),
    version:     7,
    variant:     "0b10 (RFC 9562)",
    subMs,
    subMsNs,
    sequence:    seq,
    nodeId:      node,
    entropy,
  };
}

/**
 * Creation time of a UUID v7 as a Date.
 *
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 */
export function toDate(uuid: string): Date {
  return decode(uuid).date;
}

/**
 * Creation time of a UUID v7 as Unix milliseconds.
 *
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 */
export function toUnixMs(uuid: string): number {
  return Number((parseV7(uuid) >> 80n) & 0xffff_ffff_ffffn);
}
