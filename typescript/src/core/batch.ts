/**
 * core/batch.ts - bulk UUID v7 generation.
 *
 *   batch(n) - generate n strictly increasing UUID v7 values in one call
 */

import { applyFormat, build, Pendulumium } from "./generator.ts";
import type { DefaultFormat, FormatOptions, Formatted } from "./generator.ts";

/**
 * Generate *n* strictly increasing UUID v7 values from the shared generator.
 *
 * @param n - number of UUIDs, an integer >= 1.
 * @returns UUIDs in chronological order.
 * @throws RangeError - if n is not an integer >= 1.
 * @throws ClockRollbackError - on clock rollback (unless onClockRollback() is set).
 * @example
 *   const ids = batch(1_000);
 */
export function batch<const O extends FormatOptions = DefaultFormat>(n: number, options?: O): Formatted<O>[] {
  if (!Number.isInteger(n) || n < 1) {
    throw new RangeError(`n must be an integer >= 1, got ${String(n)}.`);
  }

  const gen                    = Pendulumium;
  const results: Formatted<O>[] = [];

  for (let i = 0; i < n; i++) {
    const [ms, nsRem, counter] = gen._nextSlot(gen._lastMs, gen._lastNsRem, gen._counter);

    gen._counter         = counter;
    gen._lastMs          = ms;
    gen._lastNsRem       = nsRem;
    gen._totalGenerated += 1;
    gen._peakPerMs       = Math.max(gen._peakPerMs, counter);

    results.push(applyFormat(build(ms, nsRem, counter, gen._nodeId), options));
  }

  return results;
}
