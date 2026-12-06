/** Tests for src/bench/runner.ts - run(), profile(). */

import assert from "node:assert/strict";
import { test } from "node:test";

import { bench } from "../src/index.ts";
import { profile, run } from "../src/bench/runner.ts";

// ── run() ────────────────────────────────────────────────────────────────────

test("run", (t) => {
    const log = t.mock.method(console, "log", () => undefined);
    const r   = run(2_000);
    assert.equal(r.n, 2_000);
    assert.equal(r.collisions, 0);
    assert.ok(r.genPerSecond > 0 && r.batchPerSecond > 0 && r.decodePerSecond > 0);
    assert.equal(log.mock.callCount(), 1);
    run(10, { verbose: false });
    assert.equal(log.mock.callCount(), 1);
    assert.throws(() => run(0), RangeError);
});

// ── profile() ────────────────────────────────────────────────────────────────

test("profile", () => {
    const r = profile(0.2, { verbose: false });
    assert.ok(r.totalGenerated > 0);
    assert.ok(r.durationS >= 0.2);
    assert.ok(r.peakPerMs >= 0);
    assert.throws(() => profile(0.05), RangeError);
    assert.equal(bench.run, run);
});
