/** Tests for src/core/generator.ts - Formatted return types. */

import assert from "node:assert/strict";
import { test } from "node:test";

import { batch, Pendulumium, stream, uuid7 } from "../src/index.ts";
import type { UUIDv7 } from "../src/index.ts";

// tsc fails this file if a return type drifts from its options

// ── return types follow the options ──────────────────────────────────────────

test("return types", () => {
    const flag = Math.random() > 2;

    const plain: UUIDv7                    = uuid7();
    const raw: string                      = uuid7({ formatted: false });
    const big: bigint                      = uuid7({ asString: false });
    const scoped: UUIDv7                   = new Pendulumium(1).generate();
    const many: UUIDv7[]                   = batch(2);
    const bigs: bigint[]                   = batch(2, { asString: false });
    const lazy: UUIDv7[]                   = [...stream(2)];
    const either: UUIDv7 | string | bigint = uuid7({ asString: flag });

    assert.equal(typeof plain, "string");
    assert.equal(raw.length, 32);
    assert.equal(typeof big, "bigint");
    assert.equal(typeof scoped, "string");
    assert.equal(many.length + bigs.length + lazy.length, 6);
    assert.equal(typeof either, flag ? "string" : "bigint");
});
