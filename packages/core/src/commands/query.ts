/**
 * `query` command logic — reusable by both the CLI and the future HTTP server.
 *
 * Sandboxed: never accepts an arbitrary file path. See query/sandbox.ts.
 */

import { resolveConfig, type CoreConfig } from "../config/defaults.js";
import { resolveLogId, SandboxViolation } from "../query/sandbox.js";
import { searchLog, type SearchOptions } from "../query/search.js";
import { readMeta } from "../engine/logger.js";
import type { SummaryContract } from "../output/contract.js";

export interface QueryActionOptions {
  config?: Partial<CoreConfig>;
  /** "latest" or a bare filename. Default "latest". */
  logId?: string;
  /** Regex to search for. If omitted, requires `summary: true`. */
  pattern?: string;
  contextLines?: number;
  flags?: string;
  /** If true, re-emit the stored summary from the sidecar. */
  summary?: boolean;
}

export type QueryActionResult =
  | { kind: "summary"; summary: SummaryContract | null; logFile: string }
  | { kind: "search"; logFile: string; pattern: string; matches: unknown[]; truncated: boolean };

export async function queryAction(
  opts: QueryActionOptions = {}
): Promise<QueryActionResult> {
  const cfg = resolveConfig(opts.config);
  const logFile = await resolveLogId(opts.logId ?? "latest", cfg.logDir);

  if (opts.summary) {
    const meta = await readMeta(logFile);
    return { kind: "summary", summary: meta?.summary ?? null, logFile };
  }

  if (!opts.pattern) {
    throw new Error(
      "query requires --pattern unless --summary is set"
    );
  }

  const searchOpts: SearchOptions = {
    contextLines: opts.contextLines ?? cfg.queryContextLines,
    flags: opts.flags,
  };

  const result = await searchLog(logFile, opts.pattern, searchOpts);
  return {
    kind: "search",
    logFile: result.logFile,
    pattern: result.pattern,
    matches: result.matches,
    truncated: result.truncated,
  };
}

export { SandboxViolation };
