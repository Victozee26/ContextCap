/**
 * `run` command logic — reusable by both the CLI and the future HTTP server.
 *
 * Runs a command through the core engine: spawn, capture, log, summarize,
 * write sidecar metadata, return the summary. The caller decides how to render
 * it (JSON / text / HTTP response).
 */

import { runCommand as spawnCommand, type RunOptions } from "../engine/runner.js";
import { summarize } from "../engine/summarizer.js";
import { loadAdapter } from "../adapters/loader.js";
import { buildLogFilePath, ensureDir } from "../config/paths.js";
import { resolveConfig, type CoreConfig } from "../config/defaults.js";
import { writeMeta } from "../engine/logger.js";
import type { SummaryContract } from "../output/contract.js";

export interface RunActionOptions {
  adapterPath?: string;
  config?: Partial<CoreConfig>;
  maxFailureExcerpts?: number;
  spawn?: RunOptions;
}

export interface RunActionOutput {
  summary: SummaryContract;
  bufferTruncated: boolean;
}

export async function runAction(
  command: string,
  opts: RunActionOptions = {}
): Promise<RunActionOutput> {
  const cfg = resolveConfig(opts.config);
  await ensureDir(cfg.logDir);

  const logFile = buildLogFilePath(cfg.logDir);
  const adapter = loadAdapter(opts.adapterPath);

  const result = await spawnCommand(command, logFile, opts.spawn);
  const combined = result.stdout + "\n" + result.stderr;

  const summary = summarize({
    command: result.command,
    exitCode: result.exitCode,
    logFile: result.logFile,
    output: combined,
    adapter,
    maxFailureExcerpts: opts.maxFailureExcerpts ?? cfg.maxFailureExcerpts,
  });

  await writeMeta(result.logFile, {
    command: result.command,
    exitCode: result.exitCode,
    logFile: result.logFile,
    generatedAt: summary.generatedAt,
    summary,
  });

  return { summary, bufferTruncated: result.bufferTruncated };
}
