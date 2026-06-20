# AGENTS.md

Guide for AI coding agents working in this repo.

## Commands

```bash
# Build all packages (tsc -b, composite project references)
npm run build

# Typecheck without emitting
npm run typecheck

# Run all tests across all workspaces (vitest)
npm test

# Run a single package's tests
npm test -w @contextcap/core
npm test -w @contextcap/adapter-jest
npm test -w @contextcap/integration-opencode

# Clean build artifacts
npm run clean
```

There is no lint script yet. TypeScript strict mode is enforced via `tsc`;

both `npm run build` and `npm test` will fail on type errors.

## Architecture (do not violate)

ContextCap has three strictly separated layers. Each layer knows nothing
about the one above it. See `contextcap-spec.md` and `docs/` for the full
contracts.

1. **`packages/core`** — the engine. Runs commands, writes logs, prints a
   capped summary. **Zero knowledge of any AI agent.** This is the only
   package that touches the filesystem for command output.
2. **`packages/adapter-*`** — pure-data JSON modules that teach the engine
   to recognise a specific test runner's failure patterns. **No executable
   code.** The engine loads them via `src/adapters/loader.ts`.
3. **`packages/integration-*`** — thin shims that rewrite an AI host's tool
   calls to route through the core engine. **No test-runner knowledge.**

If logic leaks across a layer boundary, move it back. The tool that runs
commands must not know about AI agents; the tool that talks to agents must
not know about test runners.

## Output contract

`packages/core/src/output/contract.ts` defines `SummaryContract`, a versioned
public API. Any breaking change there triggers a major version bump. See
`docs/OUTPUT_CONTRACT.md`.

## Query sandbox

`packages/core/src/query/sandbox.ts` is a security boundary. The query
command must never accept an arbitrary file path. If you touch it, re-run
`packages/core/tests/sandbox.test.ts` and add cases for any new escape

attempt you can think of.

## Testing

Golden-file testing is non-negotiable (spec section 8):
`packages/core/tests/golden/` holds byte-for-byte expected summaries. When
you change the summarizer or an adapter, regenerate the golden by running
the summarizer against the fixture, eyeball the result, then commit it.
A context-saving tool that silently mangles a failure summary is worse than

no tool at all.

## Commit style

Conventional commits: `feat(<scope>):`, `fix(<scope>):`, `test(<scope>):`,
`docs:`, `chore:`. Scopes are package short names: `core`, `adapter-jest`,
`integration-opencode`.
