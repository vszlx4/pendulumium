/** Tests for spec/vectors.json - every shared vector against the typescript package. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
    betweenTimes, compare, decode, fromBytes, fromInt, InvalidUUIDError, isV7, isValid,
    sqlRange, toBytes, toHex, toInt, toUnixMs,
} from "../src/index.ts";
import { build, formatHex } from "../src/core/generator.ts";
import { deriveNodeId } from "../src/core/platform.ts";

interface Vectors {
    encode: { unix_ms: number; ns_rem: number; sequence: number; node_id: number; entropy: number; sub_ms: number; uuid: string }[];
    decode: {
        input: string; uuid: string; unix_ms: number; timestamp_ns: string; sub_ms: number;
        sub_ms_ns: number; sequence: number; node_id: number; entropy: number;
    }[];
    validation: { input: string; is_valid: boolean; is_v7: boolean }[];
    convert: { uuid: string; hex: string; int: string; bytes: string }[];
    compare: { a: string; b: string; result: number }[];
    sql_range: { start_ms: number; end_ms: number; lower: string; upper: string }[];
    between_times: { start_ms: number; end_ms: number; n: number; timestamps_ms: number[] }[];
    node_id: { seed: string; node_id: number }[];
}

const vectors = JSON.parse(
    readFileSync(new URL("../../spec/vectors.json", import.meta.url), "utf8"),
) as Vectors;

const hexBytes = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (b) => parseInt(b, 16));

// ── encode ───────────────────────────────────────────────────────────────────

test("encode", () => {
    for (const v of vectors.encode) {
        const built = formatHex(build(v.unix_ms, v.ns_rem, v.sequence, v.node_id, v.entropy));
        assert.equal(built, v.uuid, `encode ${v.uuid}`);
        assert.equal(parseInt(built.replaceAll("-", "").slice(13, 16), 16), v.sub_ms, `sub_ms for ${String(v.ns_rem)} ns`);
    }
});

// ── decode ───────────────────────────────────────────────────────────────────

test("decode", () => {
    for (const v of vectors.decode) {
        const d = decode(v.input);
        assert.deepEqual(
            {
                uuid:         d.uuid,
                unix_ms:      d.timestampMs,
                timestamp_ns: d.timestampNs.toString(),
                sub_ms:       d.subMs,
                sub_ms_ns:    d.subMsNs,
                sequence:     d.sequence,
                node_id:      d.nodeId,
                entropy:      d.entropy,
            },
            {
                uuid:         v.uuid,
                unix_ms:      v.unix_ms,
                timestamp_ns: v.timestamp_ns,
                sub_ms:       v.sub_ms,
                sub_ms_ns:    v.sub_ms_ns,
                sequence:     v.sequence,
                node_id:      v.node_id,
                entropy:      v.entropy,
            },
            `decode ${v.input}`,
        );
        assert.equal(toUnixMs(v.input), v.unix_ms);
    }
});

// ── validation ───────────────────────────────────────────────────────────────

test("validation", () => {
    for (const v of vectors.validation) {
        assert.equal(isValid(v.input), v.is_valid, `isValid ${JSON.stringify(v.input)}`);
        assert.equal(isV7(v.input),    v.is_v7,    `isV7 ${JSON.stringify(v.input)}`);
        if (!v.is_v7) assert.throws(() => decode(v.input), InvalidUUIDError);
    }
});

// ── convert ──────────────────────────────────────────────────────────────────

test("convert", () => {
    for (const v of vectors.convert) {
        const raw = hexBytes(v.bytes);
        assert.equal(toHex(v.uuid), v.hex);
        assert.equal(toInt(v.uuid).toString(), v.int);
        assert.deepEqual(toBytes(v.uuid), raw);
        assert.equal(fromInt(BigInt(v.int)), v.uuid);
        assert.equal(fromBytes(raw), v.uuid);
    }
});

// ── compare ──────────────────────────────────────────────────────────────────

test("compare", () => {
    for (const v of vectors.compare) {
        assert.equal(compare(v.a, v.b), v.result, `${v.a} vs ${v.b}`);
    }
});

// ── sql_range ────────────────────────────────────────────────────────────────

test("sql_range", () => {
    for (const v of vectors.sql_range) {
        assert.deepEqual(sqlRange(v.start_ms, v.end_ms), [v.lower, v.upper]);
    }
});

// ── between_times ────────────────────────────────────────────────────────────

test("between_times", () => {
    for (const v of vectors.between_times) {
        const ids = betweenTimes(v.start_ms, v.end_ms, v.n);
        assert.deepEqual(ids.map(toUnixMs), v.timestamps_ms, `n=${String(v.n)}`);
    }
});

// ── node_id ──────────────────────────────────────────────────────────────────

test("node_id", () => {
    for (const v of vectors.node_id) {
        assert.equal(deriveNodeId(v.seed), v.node_id, v.seed);
    }
});
