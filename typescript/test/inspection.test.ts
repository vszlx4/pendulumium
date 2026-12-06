/** Tests for src/inspection - decode(), isValid(), isV7(), compare(), sort(), checkCollisions(), findGaps(), pretty(). */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
    batch, checkCollisions, compare, decode, findGaps, fromUnixMs, InvalidUUIDError, isV7, isValid,
    pretty, sort, toDate, toUnixMs, uuid7,
} from "../src/index.ts";

const KNOWN = "019e2c01-6909-7583-800a-8afe60572a94";
const V4    = "550e8400-e29b-41d4-a716-446655440000";

// ── decode() ─────────────────────────────────────────────────────────────────

test("decode", () => {
    const d = decode(KNOWN);
    assert.equal(d.timestampMs, 1_778_854_750_473);
    assert.equal(d.version, 7);
    assert.equal(d.variant, "0b10 (RFC 9562)");
    assert.equal(d.sequence, 10);
    assert.equal(d.nodeId, 0x8afe);
    assert.equal(d.entropy, 0x60572a94);
    assert.equal(d.date.getTime(), d.timestampMs);
    assert.equal(toDate(KNOWN).toISOString(), "2026-05-15T14:19:10.473Z");
    assert.equal(decode(KNOWN.toUpperCase()).uuid, KNOWN);
    assert.throws(() => decode(V4), InvalidUUIDError);
    assert.throws(() => decode("nope"), InvalidUUIDError);
    assert.throws(() => toUnixMs(V4), InvalidUUIDError);
});

test("decode reads the max 48-bit timestamp", () => {
    assert.equal(decode("ffffffff-ffff-7fff-bfff-ffffffffffff").timestampMs, 2 ** 48 - 1);
});

// ── validator ────────────────────────────────────────────────────────────────

test("isValid and isV7", () => {
    assert.ok(isValid(V4) && !isV7(V4));
    assert.ok(isV7(uuid7()));
    assert.ok(!isValid(KNOWN.replaceAll("-", "")));
});

// ── compare() and sort() ─────────────────────────────────────────────────────

test("compare and sort", () => {
    const a = uuid7();
    const b = uuid7();
    assert.equal(compare(a, b), -1);
    assert.equal(compare(b, a), 1);
    assert.equal(compare(a, a.toUpperCase()), 0);
    assert.throws(() => compare(a, V4), InvalidUUIDError);

    const ids      = batch(50);
    const shuffled = [...ids].reverse();
    assert.deepEqual(sort(shuffled), ids);
    assert.deepEqual(sort(ids, { reverse: true }), shuffled);
    assert.deepEqual(shuffled, [...ids].reverse(), "sort must not touch its input");
});

// ── checkCollisions() ────────────────────────────────────────────────────────

test("checkCollisions", () => {
    const ids = batch(1_000);
    assert.deepEqual(checkCollisions(ids), { total: 1_000, collisions: 0, duplicates: [] });

    const dup = [KNOWN, uuid7(), KNOWN.toUpperCase()];
    assert.deepEqual(checkCollisions(dup).duplicates, [{ uuid: KNOWN, positions: [0, 2] }]);
    assert.throws(() => checkCollisions([]), RangeError);
    assert.throws(() => checkCollisions([V4]), InvalidUUIDError);
});

// ── findGaps() ───────────────────────────────────────────────────────────────

test("findGaps", () => {
    const ids = [fromUnixMs(1_700_000_000_000), fromUnixMs(1_700_000_000_100), fromUnixMs(1_700_000_005_100)];
    const r   = findGaps(ids, 1_000);
    assert.equal(r.total, 3);
    assert.equal(r.gaps, 1);
    assert.deepEqual(r.details[0], { before: ids[1], after: ids[2], gapMs: 5_000, gapSeconds: 5, index: 1 });
    assert.equal(findGaps(batch(100), 500).gaps, 0);
    assert.throws(() => findGaps([KNOWN]), RangeError);
    assert.throws(() => findGaps(ids, 0), RangeError);
    assert.throws(() => findGaps([KNOWN, V4]), InvalidUUIDError);
});

// ── pretty() ─────────────────────────────────────────────────────────────────

test("pretty", (t) => {
    const log = t.mock.method(console, "log", () => undefined);
    const out = pretty(KNOWN);
    assert.equal(out.uuid, KNOWN);
    assert.equal(log.mock.callCount(), 1);

    const text = String(log.mock.calls[0]?.arguments[0]);
    assert.match(text, /timestamp {4}2026-05-15 14:19:10\.473 UTC {2}\(1778854750473 ms\)/);
    assert.match(text, /node ID {6}0x8afe/);

    pretty(KNOWN, { print: false });
    assert.equal(log.mock.callCount(), 1);
});
