/**
 * utils/time.ts - time-based utilities for UUID v7 strings.
 *
 *   age(uuid)                   - how old this ID is, in milliseconds
 *   between(uuid, start, end)   - was this ID created within a time window
 *   fromDate(date)              - UUID rooted at a past Date
 *   fromUnixMs(ms)              - UUID rooted at a past Unix ms timestamp
 *   betweenTimes(start, end, n) - n UUIDs spread across a time range
 *
 * Times are a Date or Unix milliseconds (an integer).
 */

import { build, formatHex } from "../core/generator.ts";
import { toUnixMs } from "../inspection/decoder.ts";
import type { UUIDv7 } from "./types.ts";

/** A Date or integer Unix milliseconds. */
export type TimeInput = Date | number;

/** Normalize a Date or Unix ms to integer ms, throwing TypeError otherwise. */
export function toMs(t: TimeInput): number {
  if (t instanceof Date) {
    const ms = t.getTime();
    if (Number.isNaN(ms)) throw new TypeError("Invalid Date.");
    return ms;
  }
  if (typeof t === "number" && Number.isInteger(t)) return t;
  throw new TypeError(`Expected Date or integer Unix ms, got ${typeof t === "number" ? String(t) : typeof t}.`);
}

function assemble(ms: number): UUIDv7 {
  // sub-ms, sequence and node stay zero, entropy is fresh
  return formatHex(build(ms, 0, 0, 0)) as UUIDv7;
}

/**
 * How old a UUID v7 is, in milliseconds.
 *
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 * @example
 *   age(uuid7()) < 1_000; // true
 */
export function age(uuid: string): number {
  return Date.now() - toUnixMs(uuid);
}

/**
 * Return true if the UUID v7 was created within [start, end], inclusive.
 *
 * @throws InvalidUUIDError - if the string is not a valid UUID v7.
 * @throws TypeError - if start or end is not a Date or integer ms.
 * @throws RangeError - if start is after end.
 */
export function between(uuid: string, start: TimeInput, end: TimeInput): boolean {
  const startMs = toMs(start);
  const endMs   = toMs(end);

  if (startMs > endMs) {
    throw new RangeError(`start (${String(startMs)}ms) must not be after end (${String(endMs)}ms)`);
  }

  const ms = toUnixMs(uuid);
  return startMs <= ms && ms <= endMs;
}

/**
 * Generate a UUID v7 rooted at a past Date. Entropy is fresh on every call.
 *
 * @throws TypeError - if date is not a valid Date.
 * @throws RangeError - if date is in the future or before the Unix epoch.
 * @example
 *   toDate(fromDate(new Date("2025-01-01T00:00:00Z")));
 */
export function fromDate(date: Date): UUIDv7 {
  if (!(date instanceof Date)) throw new TypeError("Expected a Date.");
  const ms = toMs(date);

  if (ms < 0) throw new RangeError("date must be after the Unix epoch (1970-01-01 UTC).");
  if (ms > Date.now()) {
    throw new RangeError(`date is in the future (${date.toISOString()}). fromDate() only accepts past timestamps.`);
  }

  return assemble(ms);
}

/**
 * Generate a UUID v7 rooted at a past Unix millisecond timestamp.
 *
 * @throws TypeError - if ms is not an integer.
 * @throws RangeError - if ms is negative or in the future.
 * @example
 *   toUnixMs(fromUnixMs(1_700_000_000_000)); // 1700000000000
 */
export function fromUnixMs(ms: number): UUIDv7 {
  if (!Number.isInteger(ms)) throw new TypeError(`Expected integer Unix ms, got ${String(ms)}.`);
  if (ms < 0) throw new RangeError("Timestamp must be >= 0 (after Unix epoch).");
  if (ms > Date.now()) {
    throw new RangeError(`Timestamp ${String(ms)}ms is in the future. fromUnixMs() only accepts past timestamps.`);
  }

  return assemble(ms);
}

/**
 * Generate *n* UUIDs with timestamps evenly spread across [start, end].
 *
 * n = 1 gets the midpoint, n > 1 includes both ends (spacing rule in spec/README.md).
 *
 * @throws TypeError - if start or end is not a Date or integer ms.
 * @throws RangeError - if n < 1, start >= end, or either is negative or in the future.
 * @example
 *   betweenTimes(new Date("2026-01-01Z"), new Date("2026-06-01Z"), 1_000);
 */
export function betweenTimes(start: TimeInput, end: TimeInput, n: number): UUIDv7[] {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n must be an integer >= 1, got ${String(n)}.`);

  const startMs = toMs(start);
  const endMs   = toMs(end);
  const nowMs   = Date.now();

  if (startMs < 0 || endMs < 0) throw new RangeError("Timestamps must be after the Unix epoch (>= 0).");
  if (startMs > nowMs || endMs > nowMs) {
    throw new RangeError("Both start and end must be in the past. betweenTimes() only accepts past timestamps.");
  }
  if (startMs >= endMs) {
    throw new RangeError(`start (${String(startMs)}ms) must be before end (${String(endMs)}ms).`);
  }

  if (n === 1) return [assemble(startMs + Math.floor((endMs - startMs) / 2))];

  const step = (endMs - startMs) / (n - 1);
  return Array.from({ length: n }, (_, i) => assemble(Math.trunc(startMs + i * step)));
}
