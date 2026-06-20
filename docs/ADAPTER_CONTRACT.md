# Adapter Contract

An adapter teaches the core engine how to recognise failure patterns for a specific test
runner. Adapters are **pure data** — a single JSON file. The core engine never executes
adapter code, which keeps community contributions safe to load and easy to sandbox.

## Location

- The core ships a built-in generic fallback at `packages/core/adapters/generic.json`.
- Third-party adapters live in their own npm package named `@contextcap/adapter-<name>`
  and export a JSON file as their package main.

## Schema

```ts
interface AdapterDefinition {
  /** Adapter schema version. Lets the loader reject/retry on mismatch. */
  schemaVersion: string;

  /** Stable adapter name, lowercase, kebab-case. */
  name: string;

  /** Short human description. */
  description?: string;

  patterns: {
    /** A line that represents a failure. */
    failureLine?: AdapterPattern;
    /** A line that represents a pass. */
    passLine?: AdapterPattern;
    /** A line that represents a skip. */
    skipLine?: AdapterPattern;
    /** How to extract a short reason from a failure line. */
    reason?: AdapterPattern;
  };

  /** Extract integer counts (pass/fail/skip) from the full output. */
  counters?: {
    pass?: AdapterPattern;
    fail?: AdapterPattern;
    skip?: AdapterPattern;
  };

  options?: {
    /** Max number of failure excerpts to keep. Default: 10. */
    maxFailureExcerpts?: number;
    /** Lines of context around each failure line. Default: 0. */
    failureContextLines?: number;
  };
}

interface AdapterPattern {
  /** A JavaScript-flavoured regex source string (no delimiters). */
  regex: string;
  /** Regex flags. Defaults to "" (case-sensitive). Use "i" for case-insensitive. */
  flags?: string;
  /** 1-indexed capture group to read as the value. Default: 0 (whole match). */
  captureGroup?: number;
  /** Truncate the extracted value to this many characters. */
  maxLength?: number;
}
```

## Rules

1. **Pure data only.** No functions, no imports, no executable code. The loader rejects
   anything that isn't a JSON object.
2. **Regexes are JavaScript-flavoured.** Compiled by the engine via `new RegExp(...)`.
3. **A missing pattern is fine.** The engine falls back to counting `null` for any count
   it can't extract.
4. **`schemaVersion` is required.** When the loader sees a version it doesn't support it
   logs a warning and falls back to the built-in generic adapter rather than crashing.
5. **Adapters must not reference absolute paths or the filesystem.** They are patterns,
   not programs.

## Minimal example

```json
{
  "schemaVersion": "1.0",
  "name": "myrunner",
  "description": "Patterns for the myrunner test framework.",
  "patterns": {
    "failureLine": { "regex": "^FAIL\\s+(.+)$", "captureGroup": 1 },
    "reason": { "regex": "Error:\\s*(.+)", "captureGroup": 1, "maxLength": 120 }
  },
  "counters": {
    "pass": { "regex": "(\\d+)\\s+passing", "captureGroup": 1 },
    "fail": { "regex": "(\\d+)\\s+failing", "captureGroup": 1 }
  },
  "options": { "maxFailureExcerpts": 10 }
}
```

## Publishing

```bash
# package.json
{
  "name": "@contextcap/adapter-myrunner",
  "version": "1.0.0",
  "main": "./src/adapter.json",
  "files": ["src/adapter.json"]
}
```
