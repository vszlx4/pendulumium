/**
 * inspection/gaps.ts - time gap detection for sorted UUID v7 lists.
 *
 *   findGaps(uuids, thresholdMs) - find time gaps larger than a threshold
 */

import { InvalidUUIDError } from "../core/exceptions.ts";
import { toUnixMs } from "./decoder.ts";
import { isV7 } from "./validator.ts";

/** One gap found by findGaps(). */
export interface Gap {
  before: string;
  after: string;
  gapMs: number;
  gapSeconds: number;
  /** index of *before* in the input */
  index: number;
}

/** Result of findGaps(). */
export interface GapReport {
  total: number;
  gaps: number;
  details: Gap[];
}

/**
 * Find gaps larger than *thresholdMs* between neighbours in a sorted UUID v7 list.
 *
 * @param uuids - UUID v7 strings in chronological order, sort() them first if unsure.
 * @param thresholdMs - smallest gap to report, an integer >= 1 (default 1000).
 * @throws RangeError - if the list has fewer than 2 items or thresholdMs < 1.
 * @throws InvalidUUIDError - if any string is not a valid UUID v7.
 * @example
 *   findGaps(batch(100), 500).gaps; // 0
 */
export function findGaps(uuids: readonly string[], thresholdMs = 1_000): GapReport {
  if (uuids.length < 2) {
    throw new RangeError("uuids must contain at least 2 items to find gaps.");
  }
  if (thresholdMs < 1) {
    throw new RangeError(`thresholdMs must be >= 1, got ${String(thresholdMs)}.`);
  }

  for (const uuid of uuids) {
    if (!isV7(uuid)) throw new InvalidUUIDError(uuid);
  }

  const details: Gap[] = [];
  const stamps         = uuids.map(toUnixMs);

  for (let i = 0; i < uuids.length - 1; i++) {
    const gap = (stamps[i + 1] ?? 0) - (stamps[i] ?? 0);
    if (gap > thresholdMs) {
      details.push({
        before:     uuids[i] ?? "",
        after:      uuids[i + 1] ?? "",
        gapMs:      gap,
        gapSeconds: gap / 1_000,
        index:      i,
      });
    }
  }

  return { total: uuids.length, gaps: details.length, details };
}
