/** Tests for src/core/batch.ts and src/core/stream.ts - batch(), stream(). */

import assert from "node:assert/strict";
import { test } from "node:test";

import { batch, isV7, Pendulumium, stream, toInt, uuid7 } from "../src/index.ts";

// ── batch() ──────────────────────────────────────────────────────────────────

test("batch output", () => {
    const ids = batch(10);
    assert.equal(ids.length, 10);
    assert.ok(ids.every((id) => isV7(id)));
    assert.ok(batch(5, { formatted: false }).every((id) => id.length === 32));
    assert.ok(batch(5, { asString: false }).every((id) => typeof id === "bigint"));
});

test("batch is strictly increasing, also around uuid7()", () => {
    const ids = [uuid7(), ...batch(20_000), uuid7()].map(toInt);
    for (let i = 1; i < ids.length; i++) {
        assert.ok((ids[i] ?? 0n) > (ids[i - 1] ?? 0n), `id ${String(i)} goes backwards`);
    }
});

test("batch counts toward stats()", () => {
    const before = Pendulumium.stats();
    batch(25);
    assert.equal(Pendulumium.stats().totalGenerated, before.totalGenerated + 25);
});

test("batch rejects bad n", () => {
    assert.equal(batch(1).length, 1);
    assert.throws(() => batch(0), RangeError);
    assert.throws(() => batch(-1), RangeError);
    assert.throws(() => batch(1.5), RangeError);
});

// ── stream() ─────────────────────────────────────────────────────────────────

test("stream", () => {
    const ids = [...stream(5)];
    assert.equal(ids.length, 5);
    assert.ok(ids.every((id) => isV7(id)));

    let count = 0;
    for (const id of stream()) {
        assert.ok(isV7(id));
        if (++count === 100) break;
    }
    assert.equal(count, 100);

    assert.ok([...stream(3, { asString: false })].every((id) => typeof id === "bigint"));
    assert.throws(() => stream(0), RangeError);
});
