/**
 * inspection/compare.ts - chronological comparison and sorting.
 *
 *   compare(a, b)     - compare two UUIDs chronologically, returns -1 / 0 / 1
 *   sort(uuids, opts) - sort UUIDs chronologically into a new array
 *
 * The timestamp sits in the top bits, so comparing the 128-bit values
 * is enough. No field extraction needed.
 */

import { parseV7 } from "./decoder.ts";

/**
 * Compare two UUID v7 strings chronologically.
 *
 * @returns -1 if a is older, 0 if they're the same ID, 1 if a is newer.
 * @throws InvalidUUIDError - if either string is not a valid UUID v7.
 * @example
 *   compare(uuid7(), uuid7()); // -1
 */
export function compare(a: string, b: string): -1 | 0 | 1 {
  const ia = parseV7(a);
  const ib = parseV7(b);
  if (ia < ib) return -1;
  if (ia > ib) return 1;
  return 0;
}

/**
 * Return *uuids* sorted chronologically, oldest first unless reverse is set.
 *
 * @throws InvalidUUIDError - if any string is not a valid UUID v7.
 * @example
 *   sort(ids, { reverse: true });
 */
export function sort<T extends string>(uuids: readonly T[], { reverse = false }: { reverse?: boolean } = {}): T[] {
  const keyed = uuids.map((uuid) => ({ uuid, key: parseV7(uuid) }));
  keyed.sort((x, y) => {
    const order = x.key < y.key ? -1 : x.key > y.key ? 1 : 0;
    return reverse ? -order : order;
  });
  return keyed.map((k) => k.uuid);
}
