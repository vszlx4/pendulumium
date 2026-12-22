# pendulumium

**UUID v7 (RFC 9562) for every language I use - time-sorted, nanosecond-precise, collision-resistant.**

Each language is a native implementation with its own folder, docs, tests and releases. They all build the exact same 128 bits.

| Language | Folder | Install | Status |
|---|---|---|---|
| Python 3.10+ | [`python/`](python/) | `pip install "git+https://github.com/vszlx4/pendulumium.git@main#subdirectory=python"` | stable, 3.0.1 |
| TypeScript, Node 20.16+ and browsers | [`typescript/`](typescript/) | `npm install pendulumium@alpha` | alpha, 1.0.0-alpha.1 |

> This account was called `vszlx4` until December 2026 and is now `mughr4m`. Old links still lead here; use the new name in new ones.

Docs per language: [`python/README.md`](python/README.md), [`typescript/README.md`](typescript/README.md). Name mapping between them: [`spec/README.md`](spec/README.md#api-names).

## Bit layout

The full contract, generator rules and shared test vectors are in [`spec/`](spec/).

```
[127:80]  48 bits  Unix timestamp in milliseconds
[79:76]    4 bits  version = 7
[75:64]   12 bits  sub-millisecond remainder, scaled to 12 bits
[63:62]    2 bits  variant = 0b10
[61:48]   14 bits  monotonic sequence within the millisecond
[47:32]   16 bits  node ID
[31:0]    32 bits  cryptographic entropy
```

## Repo layout

```
spec/         bit layout, generator rules, vectors.json every language tests against
python/       python package (pyproject, src, tests)
typescript/   typescript package (package.json, src, test)
.github/      CI, security scanning, issue and PR templates
```

## Releases

Each language is versioned on its own. Tags are `python-v<version>`, `typescript-v<version>` and so on. `v3.0.0` is the last tag from before the split and is Python only.

## License

MIT - see [LICENSE](LICENSE). Each language folder ships its own copy.
