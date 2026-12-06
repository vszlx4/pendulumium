/**
 * inspection/collisions.ts - duplicate detection for UUID v7 lists.
 *
 *   checkCollisions(uuids) - detect and report duplicate UUIDs in a list
 */

import { InvalidUUIDError } from "../core/exceptions.ts";
import { isV7 } from "./validator.ts";

/** Result of checkCollisions(). */
export interface CollisionReport {
  total: number;
  collisions: number;
  duplicates: { uuid: string; positions: number[] }[];
}

/**
 * Detect duplicate UUIDs in a list and report where they sit.
 *
 * @throws RangeError - if the list is empty.
 * @throws InvalidUUIDError - if any string is not a valid UUID v7.
 * @example
 *   checkCollisions(batch(1_000_000)).collisions; // 0
 */
export function checkCollisions(uuids: readonly string[]): CollisionReport {
  if (uuids.length === 0) {
    throw new RangeError("uuids list must not be empty.");
  }

  for (const uuid of uuids) {
    if (!isV7(uuid)) throw new InvalidUUIDError(uuid);
  }

  const seen = new Map<string, number[]>();
  uuids.forEach((uuid, index) => {
    const key       = uuid.toLowerCase();
    const positions = seen.get(key);
    if (positions) positions.push(index);
    else seen.set(key, [index]);
  });

  const duplicates = [...seen]
    .filter(([, positions]) => positions.length > 1)
    .map(([uuid, positions]) => ({ uuid, positions }));

  return {
    total:      uuids.length,
    collisions: duplicates.length,
    duplicates,
  };
}
