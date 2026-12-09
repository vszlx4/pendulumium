# pendulumium (TypeScript)

**UUID v7 generator for TypeScript and JavaScript - RFC 9562, time-sorted, nanosecond-precise, collision-resistant.**

Native port of the [Python package](../python/). Same 128 bits, tested against the same [`spec/vectors.json`](../spec/vectors.json). Zero runtime dependencies. Node 20.16+ and modern browsers. ESM only.

```ts
import { uuid7, decode, toDate } from "pendulumium";

const id = uuid7();
// "019e2c01-6909-7583-800a-8afe60572a94"  (typed as UUIDv7)

decode(id).timestampMs; // 1778854750473
toDate(id);             // 2026-05-15T14:19:10.473Z
```

## Install

```bash
npm install pendulumium@alpha
```

Alpha for now, hence `@alpha`. Or build it from source:

```bash
git clone https://github.com/vszlx4/pendulumium.git
cd pendulumium/typescript
npm ci
npm pack          # builds dist/ and writes pendulumium-<version>.tgz
```

Then in your project:

```bash
npm install ../pendulumium/typescript/pendulumium-<version>.tgz
```

## API

Python names in `snake_case` become `camelCase`. Full mapping in [`spec/README.md`](../spec/README.md#api-names).

### Generation

```ts
import { uuid7, batch, stream, Pendulumium } from "pendulumium";

uuid7();                        // UUIDv7, hyphenated
uuid7({ formatted: false });    // string, 32 hex chars
uuid7({ asString: false });     // bigint, 128 bits

batch(1_000);                   // UUIDv7[], strictly increasing
for (const id of stream(5)) {}  // lazy, stream() with no n runs forever

const gen = new Pendulumium(0xab12); // scoped generator, explicit node ID
gen.generate();

Pendulumium.stats();
// { lastMs, counter, nodeId, totalGenerated, peakPerMs }

Pendulumium.onClockRollback((last, now) => console.warn(`clock rollback ${last} -> ${now}`));
Pendulumium.onClockRollback(null); // back to throwing ClockRollbackError
```

Return types follow the options: `uuid7()` is `UUIDv7`, `{ formatted: false }` is `string`, `{ asString: false }` is `bigint`.

### Inspection

```ts
import { decode, toDate, toUnixMs, pretty, isValid, isV7, compare, sort, checkCollisions, findGaps } from "pendulumium";

decode(id);
// { uuid, uuidInt, timestampMs, timestampNs, date, version, variant,
//   subMs, subMsNs, sequence, nodeId, entropy }

isValid(id);              // 8-4-4-4-12 format, any version
isV7(id);                 // format + version 7 + variant 0b10
compare(a, b);            // -1 | 0 | 1
sort(ids, { reverse: true });
checkCollisions(ids);     // { total, collisions, duplicates: [{ uuid, positions }] }
findGaps(ids, 1_000);     // { total, gaps, details: [{ before, after, gapMs, gapSeconds, index }] }
pretty(id);               // prints a field breakdown, returns decode(id)
```

### Time, conversion, SQL

Times are a `Date` or integer Unix milliseconds.

```ts
import { age, between, fromDate, fromUnixMs, betweenTimes, toHex, toInt, toBytes, fromInt, fromBytes, sqlRange } from "pendulumium";

age(id);                                 // ms since the ID was made
between(id, start, end);                 // inclusive
fromDate(new Date("2025-01-01Z"));       // UUID rooted at a past time
fromUnixMs(1_700_000_000_000);
betweenTimes(start, end, 1_000);         // evenly spread, for seeding

toHex(id); toInt(id); toBytes(id);       // string, bigint, Uint8Array(16)
fromInt(value); fromBytes(bytes);

const [lower, upper] = sqlRange(start, end);
// SELECT * FROM events WHERE id BETWEEN $1 AND $2
```

### Branded type

```ts
import { type UUIDv7, isUUIDv7, asUUIDv7 } from "pendulumium";

function getUser(id: UUIDv7) {}

getUser(uuid7());          // fine
getUser(asUUIDv7(raw));    // throws TypeError if raw isn't a UUID v7
getUser(raw);              // compile error: string is not UUIDv7
```

This is the same code Python's `emit_types()` prints.

### Benchmarking

```ts
import { run, profile } from "pendulumium/bench";

run(100_000);  // generation, batch, decode, collisions
profile(3);    // sustained throughput for 3 seconds
```

## Node vs browsers

| | Node | Browsers |
|---|---|---|
| milliseconds | `Date.now()` | `Date.now()` |
| sub-ms phase | `process.hrtime.bigint()` | `performance.now()`, coarsened to 5-100 µs by most browsers |
| node ID | SHA-256 of `"<pid>:<hostname>"`, same as Python | 16 random bits per page load |
| entropy | `crypto.getRandomValues()` | `crypto.getRandomValues()` |

Pass an explicit node ID (`new Pendulumium(id)`) when you need stable or coordinated node IDs, in containers or across browser tabs.

## Differences from Python

- 128-bit values are `bigint`, bytes are `Uint8Array`, times are `Date` or ms.
- `ValueError` becomes `RangeError`. `ClockRollbackError`, `InvalidUUIDError` and `PendulumiumError` keep their names.
- `age()` returns milliseconds instead of a `timedelta`.
- `decode()` returns `date` instead of `datetime_utc`, and can decode timestamps past year 9999.
- No `emit_types()`, the `UUIDv7` type is exported directly.
- Clock rollback with a callback and counter overflow busy-wait, which blocks the event loop for that long. Both are rare.

## Development

```bash
npm ci
npm run check   # tsc + eslint
npm test        # node --test, every spec vector included
npm run build   # dist/ with .d.ts
```

## License

MIT - see [LICENSE](LICENSE).
