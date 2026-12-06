/**
 * core/generator.ts - UUID v7 generator.
 *
 *   uuid7()                       - generate one UUID v7 (shared state)
 *   new Pendulumium(nodeId)       - scoped generator with explicit node ID
 *   Pendulumium#generate()        - generate one UUID v7 (per-instance, isolated state)
 *   Pendulumium.stats()           - snapshot of the shared generator state
 *   Pendulumium.onClockRollback() - register a callback for clock rollback events
 *
 * Layout, sequence and rollback rules: spec/README.md.
 *
 * Caveats:
 *   1. Counter overflow: >16_383 IDs/ms busy-waits until the next millisecond.
 *   2. Clock rollback: throws ClockRollbackError by default. With a callback
 *      registered it busy-waits until the clock catches up, which blocks the
 *      event loop for as long as the clock went back.
 *   3. Node ID collisions: the pid+hostname hash can collide in containers;
 *      pass an explicit node ID there. Browsers get a random node ID per load.
 */

import { ClockRollbackError } from "./exceptions.ts";
import { deriveNodeId, nowMsNs, randomU32 } from "./platform.ts";
import type { UUIDv7 } from "../utils/types.ts";

/** Called on clock rollback with (lastMs, currentMs). */
export type RollbackCallback = (lastMs: number, currentMs: number) => void;

/** Output options shared by uuid7(), generate(), batch() and stream(). */
export interface FormatOptions {
  /** true (default) returns a string, false a 128-bit bigint. */
  asString?: boolean;
  /** true (default) inserts RFC hyphens (8-4-4-4-12), ignored for bigint. */
  formatted?: boolean;
}

/** Options when none are passed: hyphenated string. */
export interface DefaultFormat {
  asString?: true;
  formatted?: true;
}

type AsString<O> = O extends { asString: infer A } ? A : undefined;
type Hyphens<O>  = O extends { formatted: infer F } ? F : undefined;

/** Return type for a given FormatOptions. */
export type Formatted<O extends FormatOptions> = [AsString<O>] extends [false]
  ? bigint
  : [AsString<O>] extends [true | undefined]
    ? [Hyphens<O>] extends [true | undefined]
      ? UUIDv7
      : [Hyphens<O>] extends [false]
        ? string
        : UUIDv7 | string
    : UUIDv7 | string | bigint;

/** Shared generator state, as returned by Pendulumium.stats(). */
export interface GeneratorStats {
  lastMs: number;
  counter: number;
  nodeId: number;
  totalGenerated: number;
  peakPerMs: number;
}

const MASK_48  = (1n << 48n) - 1n;
const MASK_128 = (1n << 128n) - 1n;

/** Assemble a 128-bit UUID v7 from its fields, random entropy unless given. */
export function build(ms: number, nsRem: number, seq: number, node: number, entropy?: number): bigint {
  const subMs = Math.floor((nsRem * 0xfff) / 999_999);
  const rand  = entropy === undefined ? randomU32() : entropy >>> 0;

  return (
    ((BigInt(ms) & MASK_48) << 80n) |
    (0x7n                   << 76n) |
    (BigInt(subMs)          << 64n) |
    (0b10n                  << 62n) |
    (BigInt(seq)            << 48n) |
    (BigInt(node)           << 32n) |
    BigInt(rand)
  ) & MASK_128;
}

/** Format a 128-bit value as a hyphenated or raw hex string. */
export function formatHex(value: bigint, formatted = true): string {
  const h = value.toString(16).padStart(32, "0");
  if (!formatted) return h;
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Apply FormatOptions to a built value. */
export function applyFormat<O extends FormatOptions>(value: bigint, options?: O): Formatted<O> {
  if (options?.asString === false) return value as Formatted<O>;
  return formatHex(value, options?.formatted !== false) as Formatted<O>;
}

/**
 * UUID v7 generator.
 *
 * @example
 *   // shared state, what most code wants
 *   const id = uuid7();
 *
 *   // scoped generator with an explicit node ID, for distributed setups
 *   const gen = new Pendulumium(0xab12);
 *   const id2 = gen.generate();
 */
export class Pendulumium {
  static _lastMs                                   = 0;
  static _lastNsRem                                = 0;
  static _counter                                  = 0;
  static _totalGenerated                           = 0;
  static _peakPerMs                                = 0;
  static _nodeId                                   = deriveNodeId() ?? 0;
  static _rollbackCallback: RollbackCallback | null = null;

  readonly nodeId: number;
  _lastMs    = 0;
  _lastNsRem = 0;
  _counter   = 0;

  /**
   * Create a scoped generator with its own sequence state.
   *
   * @param nodeId - 16-bit node ID (0-65535). Defaults to the process node ID.
   * @throws RangeError - if nodeId is not an integer in 0-65535.
   */
  constructor(nodeId?: number) {
    if (nodeId !== undefined && !(Number.isInteger(nodeId) && nodeId >= 0 && nodeId <= 0xffff)) {
      throw new RangeError(`nodeId must be in range 0-65535, got ${String(nodeId)}.`);
    }
    this.nodeId = nodeId ?? Pendulumium._nodeId;
  }

  /** Read the clock and return [ms, nsRem, counter] for the next ID. */
  static _nextSlot(lastMs: number, lastNsRem: number, counter: number): [number, number, number] {
    // one path for uuid7(), batch() and generate() - rollback rules in spec/README.md
    let [ms, nsRem] = nowMsNs();

    if (ms < lastMs) {
      const callback = Pendulumium._rollbackCallback;
      if (callback === null) throw new ClockRollbackError(lastMs, ms);
      callback(lastMs, ms);
      while (ms < lastMs) [ms, nsRem] = nowMsNs();
    }

    if (ms === lastMs) {
      counter += 1;
      // sub_ms sits above the sequence, it must not drop inside a ms
      nsRem = Math.max(nsRem, lastNsRem);
      if (counter > 0x3fff) {
        while (ms === lastMs) [ms, nsRem] = nowMsNs();
        counter = 0;
      }
    } else {
      counter = 0;
    }

    return [ms, nsRem, counter];
  }

  /**
   * Register a callback run on clock rollback instead of throwing.
   *
   * The generator then busy-waits until the clock is back at the last
   * issued millisecond, so IDs stay monotonic. Pass null to go back to
   * throwing ClockRollbackError.
   *
   * @example
   *   Pendulumium.onClockRollback((last, now) => console.warn(`clock rollback: ${last} -> ${now}`));
   */
  static onClockRollback(callback: RollbackCallback | null): void {
    Pendulumium._rollbackCallback = callback;
  }

  /**
   * Return a snapshot of the shared generator state.
   *
   * @example
   *   Pendulumium.stats();
   *   // { lastMs: 1748475060489, counter: 3, nodeId: 42139, ... }
   */
  static stats(): GeneratorStats {
    return {
      lastMs:         Pendulumium._lastMs,
      counter:        Pendulumium._counter,
      nodeId:         Pendulumium._nodeId,
      totalGenerated: Pendulumium._totalGenerated,
      peakPerMs:      Pendulumium._peakPerMs,
    };
  }

  /**
   * Generate one UUID v7 from the shared generator.
   *
   * @throws ClockRollbackError - on clock rollback (unless onClockRollback() is set).
   * @example
   *   uuid7();                    // "019e2c01-6909-7583-800a-8afe60572a94"
   *   uuid7({ formatted: false }); // "019e2c0169097583800a8afe60572a94"
   *   uuid7({ asString: false });  // 2140668552...n
   */
  static uuid7<const O extends FormatOptions = DefaultFormat>(options?: O): Formatted<O> {
    const [ms, nsRem, counter] = Pendulumium._nextSlot(
      Pendulumium._lastMs,
      Pendulumium._lastNsRem,
      Pendulumium._counter,
    );

    Pendulumium._counter         = counter;
    Pendulumium._lastMs          = ms;
    Pendulumium._lastNsRem       = nsRem;
    Pendulumium._totalGenerated += 1;
    Pendulumium._peakPerMs       = Math.max(Pendulumium._peakPerMs, counter);

    return applyFormat(build(ms, nsRem, counter, Pendulumium._nodeId), options);
  }

  /**
   * Generate one UUID v7 from this instance's own sequence state.
   *
   * @throws ClockRollbackError - on clock rollback (unless onClockRollback() is set).
   * @example
   *   new Pendulumium(0xab12).generate(); // "019e2c01-6909-7ab1-800a-ab1260572a94"
   */
  generate<const O extends FormatOptions = DefaultFormat>(options?: O): Formatted<O> {
    const [ms, nsRem, counter] = Pendulumium._nextSlot(this._lastMs, this._lastNsRem, this._counter);

    this._counter   = counter;
    this._lastMs    = ms;
    this._lastNsRem = nsRem;

    return applyFormat(build(ms, nsRem, counter, this.nodeId), options);
  }
}

/** Generate one UUID v7 from the shared generator. Same as Pendulumium.uuid7(). */
export function uuid7<const O extends FormatOptions = DefaultFormat>(options?: O): Formatted<O> {
  return Pendulumium.uuid7(options);
}
