/**
 * bench/runner.ts - benchmarking and profiling for pendulumium.
 *
 *   run(n)           - benchmark generation and decode speed over n IDs
 *   profile(seconds) - profile throughput over a fixed duration
 */

import { batch } from "../core/batch.ts";
import { Pendulumium } from "../core/generator.ts";
import { checkCollisions } from "../inspection/collisions.ts";
import { decode } from "../inspection/decoder.ts";

/** Result of run(). */
export interface BenchResult {
  n: number;
  genTimeMs: number;
  genPerSecond: number;
  batchTimeMs: number;
  batchPerSecond: number;
  decodeTimeMs: number;
  decodePerSecond: number;
  collisions: number;
}

/** Result of profile(). */
export interface ProfileResult {
  durationS: number;
  totalGenerated: number;
  avgPerSecond: number;
  peakPerMs: number;
  overflows: number;
}

const round = (x: number, digits: number): number => Math.round(x * 10 ** digits) / 10 ** digits;
const fmt   = (x: number): string => x.toLocaleString("en-US");

/**
 * Benchmark generation, batch generation and decode over *n* IDs.
 *
 * @param verbose - true (default) prints a report to the console.
 * @throws RangeError - if n is not an integer >= 1.
 * @example
 *   run(100_000);
 */
export function run(n = 100_000, { verbose = true }: { verbose?: boolean } = {}): BenchResult {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n must be >= 1, got ${String(n)}.`);

  const genStart = performance.now();
  const ids      = Array.from({ length: n }, () => Pendulumium.uuid7());
  const genMs    = performance.now() - genStart;

  const batchStart = performance.now();
  batch(n);
  const batchMs    = performance.now() - batchStart;

  const sample   = ids.slice(0, Math.min(n, 10_000));
  const decStart = performance.now();
  for (const id of sample) decode(id);
  const decMs    = performance.now() - decStart;

  const result: BenchResult = {
    n,
    genTimeMs:       round(genMs, 2),
    genPerSecond:    Math.floor(n / (genMs / 1_000)),
    batchTimeMs:     round(batchMs, 2),
    batchPerSecond:  Math.floor(n / (batchMs / 1_000)),
    decodeTimeMs:    round(decMs, 2),
    decodePerSecond: Math.floor(sample.length / (decMs / 1_000)),
    collisions:      checkCollisions(ids).collisions,
  };

  if (verbose) {
    const row = (label: string, ms: number, perSecond: number): string =>
      `  ${label.padEnd(24)} ${ms.toFixed(2).padStart(10)} ms   ${fmt(perSecond).padStart(12)} IDs/sec`;
    console.log(
      [
        "",
        `  pendulumium benchmark - ${fmt(n)} IDs`,
        "",
        row("generation", genMs, result.genPerSecond),
        row("batch generation", batchMs, result.batchPerSecond),
        row("decode", decMs, result.decodePerSecond),
        `  ${"collisions".padEnd(24)} ${String(result.collisions).padStart(10)}`,
        `  ${"batch speedup".padEnd(24)} ${(result.batchPerSecond / result.genPerSecond).toFixed(2).padStart(10)}x`,
        "",
      ].join("\n"),
    );
  }

  return result;
}

/**
 * Run the shared generator flat out for *seconds* and measure what happened.
 *
 * @param verbose - true (default) prints a report to the console.
 * @throws RangeError - if seconds < 0.1.
 * @example
 *   profile(3);
 */
export function profile(seconds = 5, { verbose = true }: { verbose?: boolean } = {}): ProfileResult {
  if (!(seconds >= 0.1)) throw new RangeError(`seconds must be >= 0.1, got ${String(seconds)}.`);

  // reset the peak counter so this run gets a clean reading
  Pendulumium._peakPerMs = 0;
  const beforeTotal      = Pendulumium._totalGenerated;

  let overflows = 0;
  let lastMs    = Pendulumium._lastMs;

  const start    = performance.now();
  const deadline = start + seconds * 1_000;

  while (performance.now() < deadline) {
    Pendulumium.uuid7();
    if (Pendulumium._lastMs !== lastMs) {
      if (Pendulumium._counter >= 0x3fff) overflows += 1;
      lastMs = Pendulumium._lastMs;
    }
  }

  const durationS = (performance.now() - start) / 1_000;
  const total     = Pendulumium._totalGenerated - beforeTotal;

  const result: ProfileResult = {
    durationS:      round(durationS, 3),
    totalGenerated: total,
    avgPerSecond:   Math.floor(total / durationS),
    peakPerMs:      Pendulumium._peakPerMs,
    overflows,
  };

  if (verbose) {
    console.log(
      [
        "",
        `  pendulumium profile - ${seconds.toFixed(1)}s run`,
        "",
        `  ${"duration".padEnd(24)} ${durationS.toFixed(3).padStart(10)} s`,
        `  ${"total generated".padEnd(24)} ${fmt(total).padStart(10)}`,
        `  ${"avg IDs/sec".padEnd(24)} ${fmt(result.avgPerSecond).padStart(10)}`,
        `  ${"peak IDs/ms".padEnd(24)} ${fmt(result.peakPerMs).padStart(10)}`,
        `  ${"counter overflows".padEnd(24)} ${String(overflows).padStart(10)}`,
        "",
      ].join("\n"),
    );
  }

  return result;
}
