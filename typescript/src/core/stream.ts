/**
 * core/stream.ts - lazy UUID v7 iterator.
 *
 *   stream(n) - lazily yield UUID v7 values one at a time
 */

import { Pendulumium } from "./generator.ts";
import type { DefaultFormat, FormatOptions, Formatted } from "./generator.ts";

function* emit<O extends FormatOptions>(n: number | undefined, options?: O): Generator<Formatted<O>, void, undefined> {
  for (let i = 0; n === undefined || i < n; i++) {
    yield Pendulumium.uuid7(options);
  }
}

/**
 * Lazily yield UUID v7 values from the shared generator.
 *
 * @param n - how many to yield. Omit to yield forever.
 * @throws RangeError - if n is given and not an integer >= 1.
 * @example
 *   for (const id of stream(5)) console.log(id);
 */
export function stream<const O extends FormatOptions = DefaultFormat>(
  n?: number,
  options?: O,
): Generator<Formatted<O>, void, undefined> {
  if (n !== undefined && (!Number.isInteger(n) || n < 1)) {
    throw new RangeError(`n must be an integer >= 1 or undefined, got ${String(n)}.`);
  }
  return emit(n, options);
}
