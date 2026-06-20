# TODO — ContextCap

A living list of what's done, what's next, and what's deliberately deferred.

## Done (MVP v0.1)

- [x] Core engine: run command, capture stdout/stderr + real exit code, write timestamped log.
- [x] Generic fallback adapter (pure-data, regex-based).
- [x] Query command: search latest log by pattern, sandboxed to log directory.
- [x] OpenCode integration (`tool.execute.before` hook example).
- [x] Log rotation: delete logs older than a configurable age.
- [x] Versioned output contract.
- [x] Golden-file test scaffold + unit tests.

## Next

- [ ] **Query HTTP server mode**: expose the query interface as a long-running local
  HTTP server (e.g. `contextcap serve --port <n>`) so an agent can issue many queries
  in one session without re-spawning a process each time. Keep the CLI subcommand as
  the canonical interface; the server is an additive, opt-in transport. Must inherit the
  same log-directory sandbox.
- [ ] Additional adapters: Pytest, Go test, RSpec, Mocha, Vitest.
- [ ] Adapter discovery: resolve adapters by name from installed `@contextcap/adapter-*`
  packages without the user passing a path.
- [ ] Exit-code preservation tests against commands that use shell pipes (`foo | bar`).
- [ ] CI matrix (Linux/macOS/Windows) — exit-code semantics differ on Windows.

## Deliberately deferred (out of scope for v1)

- Adapters for every test framework (only the generic + jest example ship now).
- Web UI.
- Telemetry (would be opt-in only, never silent).
- Multi-agent orchestration.

## Open questions to resolve before v1 release

- Rename package scope before publishing (`@contextcap` is a placeholder).
- Decide whether adapter `schemaVersion` mismatches fail hard or warn-and-fallback.
