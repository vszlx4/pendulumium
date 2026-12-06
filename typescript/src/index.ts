/**
 * pendulumium - UUID v7 generator (RFC 9562) for TypeScript and JavaScript.
 *
 * Time-sorted, nanosecond-precise, collision-resistant identifiers. Zero
 * runtime dependencies. Node 20.16+ and modern browsers. Same bits as the
 * python package, see spec/README.md.
 *
 * Generation:
 *   uuid7()                         // single UUID v7 string
 *   batch(n)                        // n UUIDs in one call, strictly increasing
 *   stream(n)                       // lazy iterator, finite or infinite
 *   new Pendulumium(0xab12)         // scoped generator with explicit node ID
 *   Pendulumium.stats()             // shared generator snapshot
 *   Pendulumium.onClockRollback(cb) // register clock drift callback
 *
 * Inspection:
 *   decode(id), toDate(id), toUnixMs(id), pretty(id)
 *   isValid(id), isV7(id), compare(a, b), sort(ids)
 *   checkCollisions(ids), findGaps(ids, thresholdMs)
 *
 * Time, conversion and SQL:
 *   age(id), between(id, start, end), fromDate(d), fromUnixMs(ms), betweenTimes(start, end, n)
 *   toHex(id), toInt(id), toBytes(id), fromInt(value), fromBytes(data)
 *   sqlRange(start, end)
 *
 * Types:
 *   UUIDv7, isUUIDv7(s), asUUIDv7(s)
 *
 * Benchmarking:
 *   import { run, profile } from "pendulumium/bench"; // or bench.run() from the root
 */

export { ClockRollbackError, InvalidUUIDError, PendulumiumError } from "./core/exceptions.ts";
export { Pendulumium, uuid7 } from "./core/generator.ts";
export type { DefaultFormat, FormatOptions, Formatted, GeneratorStats, RollbackCallback } from "./core/generator.ts";
export { batch } from "./core/batch.ts";
export { stream } from "./core/stream.ts";
export { decode, toDate, toUnixMs } from "./inspection/decoder.ts";
export type { DecodedUUID } from "./inspection/decoder.ts";
export { isValid, isV7 } from "./inspection/validator.ts";
export { compare, sort } from "./inspection/compare.ts";
export { pretty } from "./inspection/pretty.ts";
export { checkCollisions } from "./inspection/collisions.ts";
export type { CollisionReport } from "./inspection/collisions.ts";
export { findGaps } from "./inspection/gaps.ts";
export type { Gap, GapReport } from "./inspection/gaps.ts";
export { fromBytes, fromInt, toBytes, toHex, toInt } from "./utils/convert.ts";
export { age, between, betweenTimes, fromDate, fromUnixMs } from "./utils/time.ts";
export type { TimeInput } from "./utils/time.ts";
export { sqlRange } from "./utils/sql.ts";
export { asUUIDv7, isUUIDv7 } from "./utils/types.ts";
export type { UUIDv7 } from "./utils/types.ts";
export * as bench from "./bench/runner.ts";

export const version = "1.0.0-alpha.1";
