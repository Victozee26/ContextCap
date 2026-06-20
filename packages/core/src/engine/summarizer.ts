/**
 * Summarizer: apply a compiled adapter to captured output and build the
 * versioned `SummaryContract`.
 *
 * This is the bridge between the engine and the adapter — the only place that
 * knows what an adapter's patterns mean. Everything else treats adapters as
 * opaque data.
 */

import { type CompiledAdapter, type CompiledPattern } from "../adapters/types.js";
import {
  OUTPUT_CONTRACT_VERSION,
  type SummaryContract,
} from "../output/contract.js";
import { DEFAULT_MAX_FAILURE_EXCERPTS } from "../config/defaults.js";

/** Apply a compiled pattern; return the captured value or null. */
function match(pattern: CompiledPattern | undefined, text: string): string | null {
  if (!pattern) return null;
  const m = pattern.regex.exec(text);
  if (!m) return null;
  const group = pattern.captureGroup ?? 0;
  const value = m[group] ?? m[0] ?? "";
  return pattern.maxLength ? value.slice(0, pattern.maxLength) : value;
}

/** Count occurrences of a pattern in `text`. */
function count(pattern: CompiledPattern | undefined, text: string): number | null {
  if (!pattern) return null;
  const m = pattern.regex.exec(text);
  if (!m) return null;
  const group = pattern.captureGroup ?? 0;
  const raw = m[group] ?? m[0];
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : null;
}

/** Build a failure excerpt from a matched line, preferring the `reason` pattern. */
function extractReason(
  line: string,
  reasonPattern: CompiledPattern | undefined
): string {
  const reason = match(reasonPattern, line);
  const base = (reason && reason.trim()) || line.trim();
  return base.length > 160 ? base.slice(0, 160) + "…" : base;
}

export interface SummarizeInput {
  command: string;
  exitCode: number;
  logFile: string;
  /** Combined output to scan (stdout + stderr in arrival order). */
  output: string;
  adapter: CompiledAdapter;
  /** Override the cap from CLI/config. */
  maxFailureExcerpts?: number;
  /** Override the generatedAt timestamp (for deterministic tests). */
  generatedAt?: string;
}

/**
 * Produce a `SummaryContract` from captured output + a compiled adapter.
 *
 * Failure excerpts are capped at `maxFailureExcerpts`; `truncated` is set when
 * more matches existed than the cap.
 */
export function summarize(input: SummarizeInput): SummaryContract {
  const lines = input.output.split(/\r?\n/);
  const cap =
    input.maxFailureExcerpts ??
    input.adapter.options.maxFailureExcerpts ??
    DEFAULT_MAX_FAILURE_EXCERPTS;

  const failures: string[] = [];
  const failurePattern = input.adapter.patterns.failureLine;
  const reasonPattern = input.adapter.patterns.reason;

  if (failurePattern) {
    for (const line of lines) {
      if (failures.length >= cap) break;
      if (failurePattern.regex.test(line)) {
        failures.push(extractReason(line, reasonPattern));
      }
    }
  }

  // `truncated` = we hit the cap AND there were more matches below.
  let truncated = false;
  if (failurePattern && failures.length === cap) {
    const remaining = lines.slice();
    // Skip past the lines we already consumed to detect extras cheaply.
    let consumed = 0;
    for (const line of remaining) {
      if (consumed >= cap && failurePattern.regex.test(line)) {
        truncated = true;
        break;
      }
      if (failurePattern.regex.test(line)) consumed++;
    }
  }

  return {
    version: OUTPUT_CONTRACT_VERSION,
    command: input.command,
    exitCode: input.exitCode,
    logFile: input.logFile,
    counts: {
      pass: count(input.adapter.counters.pass, input.output),
      fail: count(input.adapter.counters.fail, input.output),
      skip: count(input.adapter.counters.skip, input.output),
    },
    failures,
    truncated,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
  };
}
