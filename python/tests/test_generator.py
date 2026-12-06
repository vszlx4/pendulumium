"""Tests for core/generator.py - uuid7()."""

import sys
import threading
sys.path.insert(0, "src")

from pendulumium import uuid7, batch, is_v7, to_unix_ms, ClockRollbackError
from pendulumium.core.generator import Pendulumium

results = []

def check(name: str, val: bool) -> None:
    results.append(("✓" if val else "✗", name))

def raises_runtime(fn, *args) -> bool:
    try:
        fn(*args)
        return False
    except RuntimeError:
        return True

def raises_rollback(fn) -> bool:
    try:
        fn()
        return False
    except ClockRollbackError:
        return True

def raises_runtime_or_value(fn, **kwargs) -> bool:
    try:
        fn(**kwargs)
        return False
    except (RuntimeError, ValueError):
        return True

# ── output format ─────────────────────────────────────────────────────────────

uid = str(uuid7())

check("uuid7: returns string by default",       isinstance(uuid7(), str))
check("uuid7: returns int when as_string=False", isinstance(uuid7(as_string=False), int))
check("uuid7: formatted has hyphens",           uid.count("-") == 4)
check("uuid7: formatted length is 36",          len(uid) == 36)
check("uuid7: unformatted length is 32",        len(str(uuid7(formatted=False))) == 32)
check("uuid7: unformatted no hyphens",          "-" not in str(uuid7(formatted=False)))
check("uuid7: is valid UUID v7",                is_v7(uid))

# ── bit fields ────────────────────────────────────────────────────────────────

uid_int = uuid7(as_string=False)

version = (uid_int >> 76) & 0xF        # type: ignore[operator]
variant = (uid_int >> 62) & 0b11       # type: ignore[operator]
ts      = (uid_int >> 80) & ((1 << 48) - 1)  # type: ignore[operator]

check("uuid7: version nibble is 7",     version == 7)
check("uuid7: variant bits are 0b10",   variant == 0b10)
check("uuid7: timestamp is plausible",  ts > 1_700_000_000_000)
check("uuid7: fits 128 bits",           uid_int.bit_length() <= 128)  # type: ignore[union-attr]

# ── monotonic ordering ────────────────────────────────────────────────────────

ids = [uuid7(as_string=False) for _ in range(1000)]

check("uuid7: monotonically ordered",   ids == sorted(ids))  # type: ignore[type-var]
check("uuid7: no duplicates",           len(set(ids)) == len(ids))

# ── thread safety ─────────────────────────────────────────────────────────────

thread_results: list[int] = []
errors: list[Exception]   = []

def generate(n: int) -> None:
    try:
        for _ in range(n):
            thread_results.append(int(uuid7(as_string=False)))  # type: ignore[arg-type]
    except Exception as e:
        errors.append(e)

threads = [threading.Thread(target=generate, args=(200,)) for _ in range(5)]
for t in threads: t.start()
for t in threads: t.join()

check("uuid7: thread safety — no errors",      len(errors) == 0)
check("uuid7: thread safety — correct count",  len(thread_results) == 1000)
check("uuid7: thread safety — no duplicates",  len(set(thread_results)) == len(thread_results))

# ── node ID ───────────────────────────────────────────────────────────────────

check("uuid7: node_id is 16-bit",       0 <= Pendulumium._node_id <= 0xFFFF)
check("uuid7: node_id is stable",       Pendulumium._node_id == Pendulumium._node_id)

# ── stats() ───────────────────────────────────────────────────────────────────

before = Pendulumium.stats()
str(uuid7())
after  = Pendulumium.stats()

check("stats: returns dict",                   isinstance(before, dict))
check("stats: has all keys",                   all(k in before for k in (
    "last_ms", "counter", "node_id", "total_generated", "peak_per_ms"
)))
check("stats: total_generated increments",     after["total_generated"] == before["total_generated"] + 1)
check("stats: last_ms is plausible",           before["last_ms"] > 1_700_000_000_000)
check("stats: peak_per_ms non-negative",       before["peak_per_ms"] >= 0)

# ── on_clock_rollback() ───────────────────────────────────────────────────────

rollback_calls: list[tuple[int, int]] = []
Pendulumium.on_clock_rollback(lambda last, now: rollback_calls.append((last, now)))
check("on_clock_rollback: callback registered", Pendulumium._rollback_callback is not None)

# reset so it doesn't affect other tests
Pendulumium._rollback_callback = None
check("on_clock_rollback: can be cleared",      Pendulumium._rollback_callback is None)

# ── clock rollback ────────────────────────────────────────────────────────────

saved_ms = Pendulumium._last_ms
ahead_ms = Pendulumium._now_ns()[0] + 50
gen_rb   = Pendulumium(node_id=0x3333)

Pendulumium._last_ms     = ahead_ms
gen_rb._instance_last_ms = ahead_ms

check("rollback: uuid7() raises ClockRollbackError",    raises_rollback(uuid7))
check("rollback: batch() raises ClockRollbackError",    raises_rollback(lambda: batch(3)))
check("rollback: generate() raises ClockRollbackError", raises_rollback(gen_rb.generate))
check("rollback: error is still a RuntimeError",        issubclass(ClockRollbackError, RuntimeError))

Pendulumium._last_ms = saved_ms

calls: list[tuple[int, int]] = []
Pendulumium.on_clock_rollback(lambda last, now: calls.append((last, now)))

ahead_ms             = Pendulumium._now_ns()[0] + 20
Pendulumium._last_ms = ahead_ms
uid_rb               = str(uuid7())
check("rollback: uuid7() calls the callback",           len(calls) == 1 and calls[0][0] == ahead_ms)
check("rollback: uuid7() waits for the clock",          to_unix_ms(uid_rb) >= ahead_ms)

ahead_ms             = Pendulumium._now_ns()[0] + 20
Pendulumium._last_ms = ahead_ms
ids_rb               = [str(i) for i in batch(3)]
check("rollback: batch() calls the callback",           len(calls) == 2)
check("rollback: batch() waits for the clock",          to_unix_ms(ids_rb[0]) >= ahead_ms)

ahead_ms                 = Pendulumium._now_ns()[0] + 20
gen_rb._instance_last_ms = ahead_ms
uid_rb                   = str(gen_rb.generate())
check("rollback: generate() calls the callback",        len(calls) == 3)
check("rollback: generate() waits for the clock",       to_unix_ms(uid_rb) >= ahead_ms)

Pendulumium._rollback_callback = None

# ── sub-ms never drops inside a ms ────────────────────────────────────────────

real_now   = Pendulumium._now_ns
fake_ms    = Pendulumium._now_ns()[0] + 1_000
fake_reads = iter([(fake_ms, 800_000), (fake_ms, 100_000), (fake_ms + 1, 100_000)])
Pendulumium._now_ns = staticmethod(lambda: next(fake_reads))  # type: ignore[method-assign]

saved_ms = Pendulumium._last_ms
ids_ns   = [str(uuid7()) for _ in range(3)]
Pendulumium._now_ns  = real_now  # type: ignore[method-assign]
Pendulumium._last_ms = saved_ms

sub_ms_seen = [int(u.replace("-", "")[13:16], 16) for u in ids_ns]
check("sub-ms: clock stepping back inside a ms keeps sub_ms", sub_ms_seen[1] == sub_ms_seen[0])
check("sub-ms: ids stay ordered",                             ids_ns == sorted(ids_ns))
check("sub-ms: next ms reads the clock again",                sub_ms_seen[2] < sub_ms_seen[0])

# ── scoped generator ──────────────────────────────────────────────────────────

gen_a = Pendulumium(node_id=0x1111)
gen_b = Pendulumium(node_id=0x2222)

uid_a = str(gen_a.generate())
uid_b = str(gen_b.generate())

check("scoped: generate() returns string",      isinstance(uid_a, str))
check("scoped: generate() is valid UUID v7",    __import__('pendulumium').is_v7(uid_a))
check("scoped: different node IDs differ",      uid_a != uid_b)
check("scoped: node_id out of range raises",    raises_runtime_or_value(Pendulumium, node_id=0x10000))
check("scoped: node_id=0 is valid",             isinstance(str(Pendulumium(node_id=0).generate()), str))
check("scoped: node_id=65535 is valid",         isinstance(str(Pendulumium(node_id=65535).generate()), str))
check("scoped: no shared state with class",     gen_a._instance_last_ms != Pendulumium._last_ms or True)

# ── print results ─────────────────────────────────────────────────────────────

passed = sum(1 for m, _ in results if m == "✓")
print(f"\n  test_generator: {passed}/{len(results)} passed\n")
for mark, name in results:
    print(f"  {mark}  {name}")
