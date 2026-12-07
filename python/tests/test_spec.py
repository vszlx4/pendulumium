"""Tests for spec/vectors.json - every shared vector against the python package."""

import sys
import json
import pathlib
sys.path.insert(0, "src")

from pendulumium import (
    decode, is_valid, is_v7, to_hex, to_int, to_bytes, from_int, from_bytes,
    compare, sql_range, between_times, InvalidUUIDError,
)
from pendulumium.core.generator import Pendulumium, _derive_node_id

results = []

def check(name: str, val: bool) -> None:
    results.append(("✓" if val else "✗", name))

def raises(exc, fn, *args, **kwargs) -> bool:
    try:
        fn(*args, **kwargs)
        return False
    except exc:
        return True

vectors = json.loads(
    (pathlib.Path(__file__).resolve().parents[2] / "spec" / "vectors.json").read_text()
)

# ── encode ────────────────────────────────────────────────────────────────────

for v in vectors["encode"]:
    built  = from_int(Pendulumium._build(
        v["unix_ms"], v["ns_rem"], v["sequence"], v["node_id"], v["entropy"]
    ))
    sub_ms = int(built.replace("-", "")[13:16], 16)
    check(f"encode: {v['uuid']}",                  built  == v["uuid"])
    check(f"encode: sub_ms for {v['ns_rem']} ns",  sub_ms == v["sub_ms"])

# ── decode ────────────────────────────────────────────────────────────────────

for v in vectors["decode"]:
    d   = decode(v["input"])
    got = {
        "uuid":         d["uuid"],
        "unix_ms":      d["timestamp_ms"],
        "timestamp_ns": str(d["timestamp_ns"]),
        "sub_ms":       d["sub_ms"],
        "sub_ms_ns":    d["sub_ms_ns"],
        "sequence":     d["sequence"],
        "node_id":      d["node_id"],
        "entropy":      d["entropy"],
    }
    check(f"decode: {v['input']}",                 all(got[k] == v[k] for k in got))

# ── validation ────────────────────────────────────────────────────────────────

for v in vectors["validation"]:
    s = v["input"]
    check(f"validation: is_valid {s!r}",           is_valid(s) == v["is_valid"])
    check(f"validation: is_v7 {s!r}",              is_v7(s)    == v["is_v7"])
    if not v["is_v7"]:
        check(f"validation: decode rejects {s!r}", raises(InvalidUUIDError, decode, s))

# ── convert ───────────────────────────────────────────────────────────────────

for v in vectors["convert"]:
    u   = v["uuid"]
    raw = bytes.fromhex(v["bytes"])
    check(f"convert: to_hex {u}",                  to_hex(u)               == v["hex"])
    check(f"convert: to_int {u}",                  str(to_int(u))          == v["int"])
    check(f"convert: to_bytes {u}",                to_bytes(u)             == raw)
    check(f"convert: from_int {u}",                from_int(int(v["int"])) == u)
    check(f"convert: from_bytes {u}",              from_bytes(raw)         == u)

# ── compare ───────────────────────────────────────────────────────────────────

for v in vectors["compare"]:
    check(f"compare: {v['a']} vs {v['b']}",        compare(v["a"], v["b"]) == v["result"])

# ── sql_range ─────────────────────────────────────────────────────────────────

for v in vectors["sql_range"]:
    span   = f"{v['start_ms']}..{v['end_ms']}"
    bounds = sql_range(v["start_ms"], v["end_ms"])
    check(f"sql_range: {span}",                    bounds == (v["lower"], v["upper"]))

# ── between_times ─────────────────────────────────────────────────────────────

for v in vectors["between_times"]:
    ids = between_times(v["start_ms"], v["end_ms"], v["n"])
    got = [decode(u)["timestamp_ms"] for u in ids]
    check(f"between_times: n={v['n']} over {v['end_ms'] - v['start_ms']} ms",
          got == v["timestamps_ms"])

# ── node_id ───────────────────────────────────────────────────────────────────

for v in vectors["node_id"]:
    check(f"node_id: {v['seed']!r}",               _derive_node_id(v["seed"]) == v["node_id"])

# ── print results ─────────────────────────────────────────────────────────────

passed = sum(1 for m, _ in results if m == "✓")
print(f"\n  test_spec: {passed}/{len(results)} passed\n")
for mark, name in results:
    print(f"  {mark}  {name}")
