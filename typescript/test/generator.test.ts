/** Tests for src/core/generator.ts - uuid7(), Pendulumium. */

import assert from "node:assert/strict";
import { test } from "node:test";

import { batch, ClockRollbackError, isV7, Pendulumium, PendulumiumError, toUnixMs, uuid7 } from "../src/index.ts";
import { nowMsNs } from "../src/core/platform.ts";

// ── output format ────────────────────────────────────────────────────────────

test("uuid7 output", () => {
    const id = uuid7();
    assert.equal(typeof id, "string");
    assert.ok(isV7(id));
    assert.equal(id, id.toLowerCase());

    const raw = uuid7({ formatted: false });
    assert.equal(raw.length, 32);
    assert.ok(!raw.includes("-"));

    const big = uuid7({ asString: false });
    assert.equal(typeof big, "bigint");
    assert.ok(big < 1n << 128n);
    assert.equal((big >> 76n) & 0xfn, 7n);
    assert.equal((big >> 62n) & 0b11n, 0b10n);
});

// ── ordering and uniqueness ──────────────────────────────────────────────────

test("uuid7 is strictly increasing and unique", () => {
    const ids = Array.from({ length: 20_000 }, () => uuid7({ asString: false }));
    for (let i = 1; i < ids.length; i++) {
        assert.ok((ids[i] ?? 0n) > (ids[i - 1] ?? 0n), `id ${String(i)} goes backwards`);
    }
    assert.equal(new Set(ids).size, ids.length);
});

test("uuid7 timestamp is now", () => {
    const before = Date.now();
    const ms     = toUnixMs(uuid7());
    assert.ok(ms >= before - 2 && ms <= Date.now() + 2);
});

test("nowMsNs stays within a ms of the wall clock", () => {
    const [ms, nsRem] = nowMsNs();
    assert.ok(Math.abs(ms - Date.now()) <= 1);
    assert.ok(nsRem >= 0 && nsRem <= 999_999);
});

test("node id is stable and 16-bit", () => {
    const node = Pendulumium.stats().nodeId;
    assert.ok(Number.isInteger(node) && node >= 0 && node <= 0xffff);
    const id = uuid7();
    assert.equal(parseInt(id.slice(24, 28), 16), node);
});

// ── stats() ──────────────────────────────────────────────────────────────────

test("stats", () => {
    const before = Pendulumium.stats();
    uuid7();
    const after  = Pendulumium.stats();
    assert.deepEqual(Object.keys(before).sort(), ["counter", "lastMs", "nodeId", "peakPerMs", "totalGenerated"]);
    assert.equal(after.totalGenerated, before.totalGenerated + 1);
    assert.ok(after.lastMs > 1_700_000_000_000);
});

// ── clock rollback ───────────────────────────────────────────────────────────

test("rollback throws ClockRollbackError on every path", () => {
    const saved  = Pendulumium._lastMs;
    const ahead  = Date.now() + 50;
    const scoped = new Pendulumium(0x3333);

    Pendulumium._lastMs = ahead;
    scoped._lastMs      = ahead;

    assert.throws(() => uuid7(), ClockRollbackError);
    assert.throws(() => batch(3), ClockRollbackError);
    assert.throws(() => scoped.generate(), ClockRollbackError);

    Pendulumium._lastMs = saved;
    assert.ok(new ClockRollbackError(2, 1) instanceof PendulumiumError);
});

test("rollback callback is called once and waits for the clock", () => {
    const calls: [number, number][] = [];
    Pendulumium.onClockRollback((last, now) => calls.push([last, now]));

    try {
        let ahead           = Date.now() + 20;
        Pendulumium._lastMs = ahead;
        assert.ok(toUnixMs(uuid7()) >= ahead);
        assert.equal(calls.length, 1);
        assert.equal(calls[0]?.[0], ahead);

        ahead               = Date.now() + 20;
        Pendulumium._lastMs = ahead;
        assert.ok(toUnixMs(batch(3)[0] ?? "") >= ahead);
        assert.equal(calls.length, 2);

        const scoped   = new Pendulumium(0x3333);
        ahead          = Date.now() + 20;
        scoped._lastMs = ahead;
        assert.ok(toUnixMs(scoped.generate()) >= ahead);
        assert.equal(calls.length, 3);
    } finally {
        Pendulumium.onClockRollback(null);
    }
});

// ── sub-ms never drops inside a ms ───────────────────────────────────────────

test("sub-ms holds inside a ms", () => {
    // the clock can tick over between the two reads, retry until both land in one ms
    for (let attempt = 0; attempt < 100; attempt++) {
        const ms                = Date.now();
        Pendulumium._lastMs     = ms;
        Pendulumium._lastNsRem  = 999_999;
        const id                = uuid7();
        if (toUnixMs(id) !== ms) continue;
        assert.equal(id.slice(15, 18), "fff");
        return;
    }
    assert.fail("never landed in the same ms");
});

// ── scoped generator ─────────────────────────────────────────────────────────

test("scoped generator", () => {
    const a = new Pendulumium(0x1111);
    const b = new Pendulumium(0x2222);

    assert.ok(a.generate().slice(24, 28) === "1111");
    assert.ok(b.generate().slice(24, 28) === "2222");
    assert.equal(new Pendulumium().nodeId, Pendulumium.stats().nodeId);
    assert.ok(isV7(new Pendulumium(0).generate()));
    assert.ok(isV7(new Pendulumium(0xffff).generate()));
    assert.throws(() => new Pendulumium(0x10000), RangeError);
    assert.throws(() => new Pendulumium(-1), RangeError);
    assert.throws(() => new Pendulumium(1.5), RangeError);
});
