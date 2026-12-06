/**
 * utils/sql.ts - SQL range helper for UUID v7 primary keys.
 *
 *   sqlRange(start, end) - UUID v7 bounds for a SQL BETWEEN clause
 */

import { formatHex } from "../core/generator.ts";
import { toMs } from "./time.ts";
import type { TimeInput } from "./time.ts";

const MASK_48 = (1n << 48n) - 1n;

function boundary(ms: number, high: boolean): string {
  const ts   = BigInt(ms) & MASK_48;
  const base = (ts << 80n) | (0x7n << 76n) | (0b10n << 62n);
  // upper bound fills sub-ms, sequence, node and entropy with ones
  const rest = high ? (0xfffn << 64n) | (0x3fff_ffff_ffff_ffffn) : 0n;
  return formatHex(base | rest);
}

/**
 * Return [lower, upper] UUID v7 bounds for a SQL BETWEEN query.
 *
 * The timestamp sits in the top bits of a UUID v7, so a time range maps
 * straight onto the primary key - no created_at column needed.
 *
 * @throws TypeError - if start or end is not a Date or integer ms.
 * @throws RangeError - if start >= end or either is negative.
 * @example
 *   const [lower, upper] = sqlRange(new Date("2026-01-01Z"), new Date("2026-12-31Z"));
 *   // WHERE id BETWEEN $1 AND $2
 */
export function sqlRange(start: TimeInput, end: TimeInput): [string, string] {
  const startMs = toMs(start);
  const endMs   = toMs(end);

  if (startMs < 0 || endMs < 0) throw new RangeError("Timestamps must be >= 0 (after Unix epoch).");
  if (startMs >= endMs) {
    throw new RangeError(`start (${String(startMs)}ms) must be before end (${String(endMs)}ms).`);
  }

  return [boundary(startMs, false), boundary(endMs, true)];
}
