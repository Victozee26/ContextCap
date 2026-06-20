# Integration Contract

An integration is a thin shim that translates "this AI host wants to run a command" into
"run it through the core engine instead." Each integration targets exactly one AI host.

## The non-negotiable rule

An integration may **only** rewrite a command from `<cmd>` to `contextcap run "<cmd>"` (or
the equivalent invocation) and read the engine's `--json` output. It must **not**:

- parse test-runner output itself,
- decide what counts as a failure,
- touch the log file directly,
- implement any adapter logic.

If logic has leaked in, move it back into the core or an adapter. An integration should be
small enough to read in two minutes.

## Hosts with hook systems

- **OpenCode**: a `tool.execute.before` hook that rewrites `bash` tool calls. See
  `packages/integration-opencode`.
- **Claude Code**: a `PreToolUse` hook of the same shape.

## Hosts without hook systems

Ship documentation only — tell the user to alias their test command, e.g. add
`"test": "contextcap run \"jest\""` to their `package.json` scripts. No code needed.

## Output contract

Integrations parse the engine's `--json` output, whose format is defined in
[`OUTPUT_CONTRACT.md`](./OUTPUT_CONTRACT.md). That format is versioned; integrations
should assert on the `version` field and fail loudly on an unexpected major version.

## Publishing

```
@contextcap/integration-<host>
```

Each integration package is independently versioned and has `@contextcap/core` as a
`peerDependency`.
