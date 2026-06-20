# @contextcap/adapter-jest

A [ContextCap](../../README.md) adapter for **Jest** test output. Pure data — no
executable code. The core engine loads this JSON and applies its patterns.

## Install

```bash
npm install @contextcap/adapter-jest
```

## Use

```bash
contextcap run "jest" --adapter ./node_modules/@contextcap/adapter-jest/src/adapter.json
```

## What it recognises

- **Failure lines**: `FAIL`, `✕`, and the Jest `●` bullet marker.
- **Pass lines**: `PASS`, `✓`.
- **Reason**: `AssertionError:` / `Error:` messages (truncated to 200 chars).
- **Counts**: the `Tests: N passed, N failed, N skipped` summary line.

## Contract

See [`docs/ADAPTER_CONTRACT.md`](../../docs/ADAPTER_CONTRACT.md) for the full
pure-data schema. This adapter conforms to `schemaVersion: "1.0"`.

## Contributing

This package is also a **template** for new adapters. Copy it, rename, edit the
JSON, publish as `@contextcap/adapter-<name>`. No build step required — the
engine reads the JSON directly.
