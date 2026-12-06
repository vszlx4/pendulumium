# pendulumium spec

The contract every language implementation follows. If an implementation disagrees with this file, the implementation is wrong. `vectors.json` holds fixed cases every language must pass.

## Bit layout

128 bits, big-endian, RFC 9562 UUID v7 compatible.

```
bits      size  field      value
[127:80]  48    unix_ms    Unix time in milliseconds, masked to 48 bits
[79:76]    4    version    0b0111
[75:64]   12    sub_ms     sub-millisecond bucket, see below
[63:62]    2    variant    0b10
[61:48]   14    sequence   per-millisecond counter, see below
[47:32]   16    node_id    see below
[31:0]    32    entropy    fresh CSPRNG bits for every ID
```

## Fields

**sub_ms.** `ns_rem` is the nanoseconds inside the current millisecond (`0..999_999`). It is scaled into 12 bits with integer math:

```
sub_ms    = (ns_rem * 0xFFF) // 999_999        # encode, 0..4095
sub_ms_ns = (sub_ms * 999_999) // 0xFFF        # decode, approximate ns_rem
timestamp_ns = unix_ms * 1_000_000 + sub_ms_ns
```

A platform with a coarser clock (browsers) still uses this formula on whatever `ns_rem` it can measure. Whole milliseconds must come from the wall clock (`time.time_ns()`, `Date.now()`), so rollback detection sees real clock steps; a monotonic clock may only supply the phase inside the millisecond.

**sequence.** Each generator keeps `last_ms` and `counter`:

- same millisecond as `last_ms`: `counter += 1`, and `ns_rem` is raised to the previous ID's `ns_rem` if the clock read lower (sub_ms sits above the sequence, so a lower sub_ms would sort the ID before its predecessor)
- new millisecond: `counter = 0`
- `counter` past `0x3FFF`: wait until the clock reaches the next millisecond, then `counter = 0`

**node_id.** Explicit when given (`0..65535`, anything else is an error). Otherwise derived once per process: SHA-256 of the UTF-8 string `"<pid>:<hostname>"`, read as a big-endian integer, `& 0xFFFF` (the last two digest bytes). Runtimes without a pid or hostname (browsers) use 16 random bits per page load.

**entropy.** 32 bits from the platform CSPRNG (`secrets`, `crypto.getRandomValues`), never a seeded PRNG.

## Generators

- The **shared generator** backs `uuid7`, `batch` and `stream`. One `last_ms` / `counter` for the whole process.
- A **scoped generator** (`Pendulumium(node_id)`) keeps its own `last_ms` / `counter` and node ID.
- `batch(n)` returns `n` IDs from the shared generator in strictly increasing order.
- `stats()` reports the shared generator: `last_ms`, `counter`, `node_id`, `total_generated`, `peak_per_ms`. Every ID from `uuid7`, `batch` and `stream` counts.

### Clock rollback

When the clock reads a millisecond lower than `last_ms` (NTP step, VM drift):

- with a rollback callback registered: call it once with `(last_ms, now_ms)`, wait until the clock is back at `last_ms` or later, then continue
- without one: raise `ClockRollbackError` (a `PendulumiumError`; Python also makes it a `RuntimeError`)

This applies to the shared generator (`uuid7`, `batch`, `stream`) and to scoped generators. IDs from one generator never go backwards.

## Strings and conversions

- Output is lowercase, hyphenated `8-4-4-4-12`. Input is case-insensitive.
- hex: the 32 hex characters without hyphens.
- int: the 128-bit unsigned value, big-endian. Languages without native 128-bit ints use their big-int type.
- bytes: 16 bytes, big-endian.

## Validation

- `is_valid`: matches `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`, case-insensitive. Any version.
- `is_v7`: `is_valid`, 13th hex character is `7`, and the top two bits of the 17th hex character are `0b10` (`8`, `9`, `a`, `b`).
- Functions that take a UUID v7 (`decode`, `compare`, `sort`, `check_collisions`, `find_gaps`, time helpers) raise `InvalidUUIDError` on anything `is_v7` rejects. Conversions only need `is_valid`.

## Ordering

`compare(a, b)` compares the 128-bit values: `-1`, `0`, `+1`. Case doesn't matter. `sort` is ascending by the same key.

## Time helpers

- `from_unix_ms(ms)` / `from_datetime(dt)`: `unix_ms` from the input, `sub_ms`, `sequence` and `node_id` zero, fresh entropy. Input must be `>= 0` and not in the future.
- `between_times(start, end, n)`: same assembly for each timestamp. `n = 1` gives `start + (end - start) // 2`. `n > 1` gives `trunc(start + i * ((end - start) / (n - 1)))` for `i` in `0..n-1`, with the division in float64.
- `sql_range(start, end)`: `lower` has `unix_ms = start`, version and variant set, everything else `0`. `upper` has `unix_ms = end`, version and variant set, everything else `1`.

Decoding to a native date type can fail where that type ends (Python `datetime` stops at year 9999; the max 48-bit timestamp is year 10889). The raw fields always decode.

## API names

Each language follows its own naming style. Behavior is the same.

| Python | TypeScript |
|---|---|
| `uuid7(as_string, formatted)` | `uuid7({ asString, formatted })` |
| `batch(n)`, `stream(n)` | `batch(n)`, `stream(n)` |
| `Pendulumium(node_id).generate()` | `new Pendulumium(nodeId).generate()` |
| `Pendulumium.stats()`, `.on_clock_rollback(cb)` | `Pendulumium.stats()`, `.onClockRollback(cb)` |
| `decode()`, `to_datetime()`, `to_unix_ms()` | `decode()`, `toDate()`, `toUnixMs()` |
| `is_valid()`, `is_v7()`, `compare()`, `sort()` | `isValid()`, `isV7()`, `compare()`, `sort()` |
| `pretty()`, `check_collisions()`, `find_gaps()` | `pretty()`, `checkCollisions()`, `findGaps()` |
| `to_hex()`, `to_int()`, `to_bytes()`, `from_int()`, `from_bytes()` | `toHex()`, `toInt()`, `toBytes()`, `fromInt()`, `fromBytes()` |
| `age()`, `between()`, `from_datetime()`, `from_unix_ms()`, `between_times()` | `age()`, `between()`, `fromDate()`, `fromUnixMs()`, `betweenTimes()` |
| `sql_range()` | `sqlRange()` |
| `emit_types()` | `UUIDv7`, `isUUIDv7()`, `asUUIDv7()` exported directly |
| `bench.run()`, `bench.profile()` | `run()`, `profile()` from `pendulumium/bench` |
| `ValueError` | `RangeError` |

## vectors.json

Ints that can pass `2^53` are decimal strings. Sections:

```
encode         fields + fixed entropy -> uuid
decode         uuid (any case) -> normalized uuid and every field
validation     string -> is_valid, is_v7
convert        uuid -> hex, int, bytes (hex)
compare        a, b -> -1 / 0 / +1
sql_range      start_ms, end_ms -> lower, upper
between_times  start_ms, end_ms, n -> unix_ms of each generated ID
node_id        "<pid>:<hostname>" seed -> node ID
```

The Python reference generates the file. When a vector changes, every language changes with it in the same PR.
