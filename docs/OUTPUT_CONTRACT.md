# Output Contract

The summary that `@contextcap/core` prints is a **public, versioned API**. The moment two
integrations both parse it, the format is a contract other people's code depends on. Any
breaking change to the fields below triggers a **major version bump** under semver.

## Current version

`1.0.0`

## Machine-readable form

When `contextcap run` is invoked with `--json`, the engine prints a single JSON object to
stdout that conforms to `SummaryContract`:

```ts
interface SummaryContract {
  /** Contract version, semver. Bumped only on breaking change. */
  version: "1.0.0";

  /** The command string that was run, exactly as passed. */
  command: string;

  /** The real exit code of the wrapped command (NOT the engine's own exit code). */
  exitCode: number;

  /** Absolute path to the full log file on disk. */
  logFile: string;

  /** Pass/fail/skip counts. `null` means the adapter couldn't extract a count. */
  counts: {
    pass: number | null;
    fail: number | null;
    skip: number | null;
  };

  /** Capped list of failure excerpts. Never uncapped — that defeats the tool. */
  failures: string[];

  /** True if `failures` was truncated because more matches existed than the cap. */
  truncated: boolean;

  /** ISO-8601 timestamp the run completed. */
  generatedAt: string;
}
```

## Human-readable form

Without `--json`, the engine prints a compact text summary to stdout. The text form is
**not** a stable contract — only the JSON form is. Integrations that need to parse
output must use `--json`.

## Stability rules

- Adding a new optional field is a **minor** bump.
- Removing or renaming a field, or changing its type, is a **major** bump.
- Changing the meaning of an existing field is a **major** bump.
- The engine's own process exit code mirrors the wrapped command's exit code, so callers
  can rely on `$?` without parsing. This is part of the contract.
