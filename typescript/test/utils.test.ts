/** Tests for src/utils - convert, time, sql and branded types. */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
    age, asUUIDv7, between, betweenTimes, fromBytes, fromDate, fromInt, fromUnixMs, InvalidUUIDError,
    isUUIDv7, isV7, sqlRange, toBytes, toHex, toInt, toUnixMs, uuid7,
} from "../src/index.ts";
import type { UUIDv7 } from "../src/index.ts";

// ── convert ──────────────────────────────────────────────────────────────────

test("convert round trips", () => {
    const id = uuid7();
    assert.equal(fromInt(toInt(id)), id);
    assert.equal(fromBytes(toBytes(id)), id);
    assert.equal(toHex(id), id.replaceAll("-", ""));
    assert.equal(fromInt(toInt(id), { formatted: false }), toHex(id));
    assert.equal(toBytes(id).length, 16);
    assert.throws(() => toHex("bad"), InvalidUUIDError);
    assert.throws(() => fromInt(-1n), RangeError);
    assert.throws(() => fromInt(1n << 128n), RangeError);
    assert.throws(() => fromBytes(new Uint8Array(15)), RangeError);
});

// ── time ─────────────────────────────────────────────────────────────────────

test("age and between", () => {
    const id  = uuid7();
    const now = Date.now();
    assert.ok(age(id) >= 0 && age(id) < 1_000);
    assert.ok(between(id, now - 5_000, new Date(now + 5_000)));
    assert.ok(!between(id, 0, 1));
    assert.throws(() => between(id, 2, 1), RangeError);
    assert.throws(() => between(id, 1.5, 2), TypeError);
});

test("fromDate and fromUnixMs", () => {
    const d  = new Date("2025-01-01T00:00:00Z");
    const id = fromDate(d);
    assert.ok(isV7(id));
    assert.equal(toUnixMs(id), d.getTime());
    assert.equal(id.slice(14, 23), "7000-8000", "sub-ms, sequence zero");
    assert.equal(id.slice(24, 28), "0000", "node zero");
    assert.notEqual(fromUnixMs(1_700_000_000_000), fromUnixMs(1_700_000_000_000));
    assert.throws(() => fromDate(new Date(Date.now() + 60_000)), RangeError);
    assert.throws(() => fromDate(new Date(-1)), RangeError);
    assert.throws(() => fromDate(new Date("nope")), TypeError);
    assert.throws(() => fromUnixMs(-1), RangeError);
    assert.throws(() => fromUnixMs(1.5), TypeError);
});

test("betweenTimes", () => {
    const ids = betweenTimes(new Date("2025-01-01Z"), new Date("2025-12-31Z"), 100);
    assert.equal(ids.length, 100);
    assert.ok(ids.every((id) => isV7(id)));
    assert.throws(() => betweenTimes(2, 1, 3), RangeError);
    assert.throws(() => betweenTimes(1, 2, 0), RangeError);
    assert.throws(() => betweenTimes(1, Date.now() + 60_000, 3), RangeError);
});

// ── sql ──────────────────────────────────────────────────────────────────────

test("sqlRange", () => {
    const [lower, upper] = sqlRange(new Date("2025-01-01Z"), new Date("2025-12-31Z"));
    const mid            = fromDate(new Date("2025-06-15Z"));
    assert.ok(isV7(lower) && isV7(upper));
    assert.ok(toInt(lower) < toInt(mid) && toInt(mid) < toInt(upper));
    assert.ok(toInt(fromDate(new Date("2024-01-01Z"))) < toInt(lower));
    assert.throws(() => sqlRange(5, 5), RangeError);
    assert.throws(() => sqlRange(-1, 5), RangeError);
});

// ── branded type ─────────────────────────────────────────────────────────────

test("UUIDv7 brand", () => {
    const id: UUIDv7 = uuid7();
    assert.ok(isUUIDv7(id));
    assert.equal(asUUIDv7(id), id);
    assert.ok(!isUUIDv7("550e8400-e29b-41d4-a716-446655440000"));
    assert.throws(() => asUUIDv7("nope"), TypeError);
});
