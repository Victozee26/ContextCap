# ContextCap — Project Spec (v0.1)

> Working name. Rename before you publish — "contextcap" is taken-adjacent on npm, check first.

## 1. Problem Statement

AI coding agents (OpenCode, Claude Code, Cursor, etc.) run shell commands — most expensively, test suites — and the full raw stdout/stderr gets dumped straight into the model's context window. A failing Jest suite with a long stack trace can burn thousands of tokens on noise the agent doesn't need, crowding out the actual reasoning space and inflating cost per turn.

**Core idea:** intercept the command, redirect full output to a log file on disk, return only a small, useful summary to the agent. If the agent needs more, it queries the log file directly — selectively, not in bulk.

## 2. Non-Negotiable Design Principle

The tool that *runs commands and writes logs* must know nothing about AI agents.
The tool that *talks to AI agents* must know nothing about test runners.

If you violate this, you've built an OpenCode plugin, not an open-source tool. Every "any stack" claim lives or dies on this separation.

## 3. Three-Layer Architecture

**Layer 1 — Core Engine (the only layer that matters for "any stack")**
A standalone command-line tool, installable globally via npm, with zero knowledge of any AI agent's existence. Wraps an arbitrary shell command, captures stdout/stderr faithfully (including the real exit code — pipe-related exit code loss is the single most common bug in tools like this), writes the full output to a timestamped log file, and prints a capped summary to its own stdout. Works identically whether invoked by a human, a CI pipeline, or an AI agent. This is the only piece that should ever go on npm as the "main" package.

**Layer 2 — Adapters (precision, optional)**
Small, independently-loadable modules that know how to recognize failure patterns for a specific tool — Jest, Pytest, Go test, RSpec, etc. Each adapter defines: what counts as a failure line, how to extract a short reason, and how to count pass/fail/skip. The engine ships with one generic regex-based fallback adapter so it's useful on day one without any adapter installed. Adapters are opt-in and community-contributable — this is where "any stack" actually gets fulfilled over time, without touching the core.

**Layer 3 — Integrations (per-AI-host glue)**
Thin shims, one per AI coding agent, that translate "agent wants to run a command" into "run it through the core engine instead." For OpenCode this is a `tool.execute.before` hook that rewrites the command. For Claude Code this is a PreToolUse hook. For anything without a hook system, this is just documentation telling the user to alias their test command. Each integration should be small enough to read in two minutes — if it's not, logic has leaked in from Layer 1 and needs to move back.

## 4. The Query Interface (the part most people forget)

Logging to a file is useless if nothing ever reads it selectively. The core engine must expose a second command — a query mode — that the agent (or human) can call afterward: search the log by pattern, return N lines of context around a match, or return just the failure summary again. This must be **sandboxed to the tool's own log directory only**. It must never accept an arbitrary file path. An agent that's been prompt-injected should not be able to use your "test log reader" to read `.env` or `/etc/passwd` and hand the contents back disguised as test output. Treat this as a security boundary, not a nice-to-have.

## 5. Output Contract (treat as a public API)

The moment two integrations both parse the core engine's summary output, that output format is a contract other people's code depends on. Define it once, version it, and don't break it casually. It needs to communicate at minimum: pass/fail/skip counts, exit code, path to the full log file, and a capped list of failure excerpts (capped at a fixed line count, not "however many there are" — uncapped defeats the entire purpose of the tool).

## 6. Stack & Tooling Choices (MERN-aligned)

- **Language:** TypeScript — gives you a typed contract between the three layers, which matters a lot once strangers start writing adapters and integrations against your interfaces.
- **Runtime:** Node.js — matches your existing stack, no context-switching for you or contributors.
- **Distribution:** npm package, scoped (e.g. `@yourname/contextcap-core`), with adapters and integrations as separate optional packages so installing the core doesn't drag in every language's adapter.
- **CLI framework:** any standard Node CLI argument-parsing library — keep this swappable, it's not core logic.
- **Logs directory:** configurable, defaulting to a project-local hidden folder, with a documented TTL/rotation policy so it doesn't silently fill someone's disk.

## 7. MVP Scope (build this first, nothing more)

1. Core engine: run a command, capture output + real exit code, write full log, print capped summary.
2. One generic fallback adapter (regex-based, language-agnostic failure detection).
3. Query command: search the most recent log by pattern, sandboxed to the log directory.
4. One integration: OpenCode, since that's where you're starting.
5. Log rotation: delete logs older than a configurable age.

Explicitly **out of scope for v1**: adapters for every test framework, a web UI, telemetry, multi-agent orchestration. Resist scope creep — every layer you add before the MVP works is a layer you'll have to redesign once real usage proves your assumptions wrong.

## 8. Testing Strategy

Golden-file testing: feed the engine canned, real captured output from actual Jest/Pytest/Go test runs (success and failure cases), assert the summary extraction is correct byte-for-byte. This is non-negotiable — a context-saving tool that silently mangles a failure summary is worse than no tool at all, because the agent will confidently act on wrong information.

## 9. Open Source Logistics

- **License:** MIT, unless you have a specific reason for something else.
- **README must lead with the problem, not the architecture** — "your AI agent is burning context on test output" sells the tool in one line; the three-layer diagram is page two.
- **Adapters and integrations should have a documented contract/interface** in the README from day one, even before you have contributors, so the first external adapter PR doesn't require you to invent the rules on the spot.
- **Versioning:** semver, with the output contract (Section 5) treated as the thing that triggers a major version bump if it changes.

## 10. Open Questions for You (not placeholders — these change the architecture)

- Do you want adapters to be pure data (a JSON/YAML pattern file) or executable code (a small JS module)? Pure data is safer for community contributions and easier to sandbox; executable code is more powerful but means you're running third-party code inside your own tool.
- Should the query interface be a separate CLI subcommand, or should it also be exposed as a long-running local server the agent can hit repeatedly without re-spawning a process each time? This matters for latency if the agent queries the log many times in one session.
