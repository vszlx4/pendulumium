/**
 * core/platform.ts - clock, entropy and node ID for node and browsers.
 *
 *   nowMsNs()      - current Unix ms and nanoseconds inside that ms
 *   randomU32()    - 32 bits from crypto.getRandomValues()
 *   deriveNodeId() - SHA-256("<pid>:<hostname>") & 0xFFFF on node, random in browsers
 *
 * Whole milliseconds always come from Date.now(). The phase inside the ms
 * comes from process.hrtime.bigint() on node, anchored to the wall clock and
 * re-anchored when they drift more than 1 ms apart. Browsers use
 * performance.timeOrigin + performance.now(), which most of them coarsen
 * to 5-100 µs, so sub_ms carries less detail there.
 */

interface NodeProcess {
  pid: number;
  hrtime: { bigint(): bigint };
  getBuiltinModule?: (id: string) => unknown;
}

interface NodeCrypto {
  createHash(algorithm: string): {
    update(data: string): { digest(): Uint8Array };
  };
}

interface NodeOs {
  hostname(): string;
}

const proc = (globalThis as { process?: NodeProcess }).process;
const perf = (globalThis as { performance?: { timeOrigin: number; now(): number } }).performance;
const hr   = typeof proc?.hrtime.bigint === "function" ? proc.hrtime : undefined;

let anchorNs = 0n;
let anchorHr = 0n;

function reanchor(wallMs: number): void {
  anchorNs = BigInt(wallMs) * 1_000_000n;
  anchorHr = hr ? hr.bigint() : 0n;
}

if (hr) {
  // first guess at the sub-ms phase, corrected on the first drift below
  anchorNs = BigInt(perf ? Math.round((perf.timeOrigin + perf.now()) * 1_000) : Date.now() * 1_000) * 1_000n;
  anchorHr = hr.bigint();
}

/** Nanoseconds inside *wallMs* from the high-res clock, clamped to that ms. */
function phase(wallMs: number): number {
  let ns: bigint;
  if (hr) {
    ns = anchorNs + (hr.bigint() - anchorHr);
  } else if (perf) {
    ns = BigInt(Math.round((perf.timeOrigin + perf.now()) * 1_000)) * 1_000n;
  } else {
    return 0;
  }

  const estMs = Number(ns / 1_000_000n);
  if (estMs === wallMs) return Number(ns % 1_000_000n);
  // the monotonic clock drifted off the wall clock (NTP, sleep), pull it back
  if (hr && Math.abs(estMs - wallMs) > 1) reanchor(wallMs);
  return estMs < wallMs ? 0 : 999_999;
}

/**
 * Return [unixMs, nsRem] where nsRem is 0-999_999 inside that ms.
 *
 * unixMs is Date.now(), so rollback detection sees the real wall clock.
 * nsRem comes from the high-res clock and can read early or late by the
 * drift between the two; generators keep it non-decreasing inside a ms.
 */
export function nowMsNs(): [number, number] {
  const wallMs = Date.now();
  return [wallMs, phase(wallMs)];
}

const pool    = new Uint32Array(256);
let poolIndex = pool.length;

/** Return 32 random bits from the platform CSPRNG. */
export function randomU32(): number {
  if (poolIndex === pool.length) {
    globalThis.crypto.getRandomValues(pool);
    poolIndex = 0;
  }
  return pool[poolIndex++] ?? 0;
}

/**
 * Derive the 16-bit node ID from "<pid>:<hostname>", or from *seed* if given.
 *
 * Returns undefined for a seed when node:crypto isn't there (browsers).
 */
export function deriveNodeId(seed?: string): number | undefined {
  const crypto = proc?.getBuiltinModule?.("node:crypto") as NodeCrypto | undefined;
  const os     = proc?.getBuiltinModule?.("node:os") as NodeOs | undefined;

  if (crypto && (seed !== undefined || (proc && os))) {
    const input  = seed ?? `${String(proc?.pid)}:${String(os?.hostname())}`;
    const digest = crypto.createHash("sha256").update(input).digest();
    return (((digest[30] ?? 0) << 8) | (digest[31] ?? 0)) & 0xffff;
  }

  // no pid or hostname (browsers), spec says 16 random bits per load
  return seed === undefined ? randomU32() & 0xffff : undefined;
}
