# @contextcap/integration-opencode

The [ContextCap](../../README.md) integration for **OpenCode**. A thin plugin
that rewrites bash tool calls to route through the ContextCap core engine, so
full command output goes to a log file and the agent only sees a capped summary.

This is Layer 3 glue — it owns **no** logic beyond rewriting `<cmd>` to
`contextcap run "<cmd>"`. It knows nothing about test runners, log files, or
failure parsing. All rewrite logic lives in [`src/rewrite.ts`](src/rewrite.ts)
and is unit-tested.

## Install

```bash
npm install @contextcap/integration-opencode @contextcap/core
```

## Configure

Add the plugin to your `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [
    ["@contextcap/integration-opencode", { "include": ["test", "jest", "pytest", "go test"] }]
  ]
}
```

Restart opencode for the change to take effect (config is loaded once at start).

## Options

All optional.

| Option     | Type       | Default           | Description                                                                 |
| ---------- | ---------- | ----------------- | --------------------------------------------------------------------------- |
| `binary`   | `string`   | `"contextcap"`    | Path to the contextcap binary.                                              |
| `include`  | `string[]` | (wrap all)        | Only wrap commands containing one of these substrings.                      |
| `exclude`  | `string[]` | `["contextcap"]`  | Never wrap commands starting with these. Prevents double-wrapping queries.  |
| `extraArgs`| `string[]` | `[]`              | Extra args for `contextcap run` (e.g. `["--json"]`).                        |

## How it works

The plugin registers a `tool.execute.before` hook. When the agent invokes the
bash tool, the hook rewrites the command:

```
npm test          ->   contextcap run "npm test"
jest --config x   ->   contextcap run "jest --config x"
```

Commands already starting with `contextcap` (e.g. `contextcap query --pattern
foo`) are left alone, so the agent can still query a log for more detail
without being re-wrapped.

The agent then sees ContextCap's capped summary instead of thousands of tokens
of raw output. If it needs more, it runs `contextcap query --pattern ...` itself.

## Contract

See [`docs/INTEGRATION_CONTRACT.md`](../../docs/INTEGRATION_CONTRACT.md). This
integration only rewrites commands and never parses test-runner output.
