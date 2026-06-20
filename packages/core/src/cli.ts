#!/usr/bin/env node
/**
 * ContextCap CLI.
 *
 * Subcommands:
 *   contextcap run <command...>     run a command, log full output, print summary
 *   contextcap query [flags]        search the latest/named log, sandboxed
 *   contextcap rotate [flags]       delete logs older than a TTL
 *
 * The engine's own process exit code mirrors the wrapped command's exit code,
 * so callers can rely on $? without parsing output. This is part of the
 * output contract.
 */

import { Command } from "commander";
import { runAction } from "./commands/run.js";
import { queryAction, SandboxViolation } from "./commands/query.js";
import { rotateAction } from "./commands/rotate.js";
import { formatSummaryText, type SummaryContract } from "./output/contract.js";

const program = new Command();

program
  .name("contextcap")
  .description("Intercept shell commands, log full output, return a capped summary.")
  .version("0.1.0");

program
  .command("run <command...>")
  .description("run a command, log full output to disk, print a capped summary")
  .option("--adapter <path>", "path to a pure-data adapter JSON")
  .option("--log-dir <path>", "log directory (default .contextcap/logs)")
  .option("--max-failures <n>", "max failure excerpts in the summary", parseInt)
  .option("--json", "emit the summary as a versioned JSON object")
  .action(async (cmd: string[], opts: Record<string, unknown>) => {
    const command = cmd.join(" ");
    try {
      const { summary, bufferTruncated } = await runAction(command, {
        adapterPath: opts.adapter as string | undefined,
        config: { logDir: opts.logDir as string | undefined },
        maxFailureExcerpts: opts.maxFailures as number | undefined,
      });
      if (opts.json) {
        console.log(JSON.stringify(summary));
      } else {
        console.log(formatSummaryText(summary));
        if (bufferTruncated) {
          console.error(
            "contextcap: in-memory buffer truncated; full output is in the log file."
          );
        }
      }
      process.exit(summary.exitCode);
    } catch (err) {
      console.error(
        `contextcap run: ${err instanceof Error ? err.message : String(err)}`
      );
      process.exit(1);
    }
  });

program
  .command("query")
  .description("search the latest (or named) log, sandboxed to the log directory")
  .option("--log <id>", "log id: 'latest' (default) or a bare filename")
  .option("--pattern <regex>", "regex to search for")
  .option("--context <n>", "lines of context around each match", parseInt)
  .option("--flags <flags>", "regex flags (default 'i')")
  .option("--summary", "re-emit the stored summary for the log")
  .option("--log-dir <path>", "log directory (default .contextcap/logs)")
  .option("--json", "emit the result as JSON")
  .action(async (opts: Record<string, unknown>) => {
    try {
      const result = await queryAction({
        logId: opts.log as string | undefined,
        pattern: opts.pattern as string | undefined,
        contextLines: opts.context as number | undefined,
        flags: opts.flags as string | undefined,
        summary: Boolean(opts.summary),
        config: { logDir: opts.logDir as string | undefined },
      });

      if (opts.json) {
        console.log(JSON.stringify(result));
        return;
      }

      if (result.kind === "summary") {
        if (result.summary) {
          console.log(formatSummaryText(result.summary as SummaryContract));
        } else {
          console.log(`no stored summary for ${result.logFile}`);
        }
      } else {
        console.log(`log: ${result.logFile}`);
        console.log(`pattern: ${result.pattern}`);
        console.log(`matches: ${(result.matches as unknown[]).length}`);
        for (const m of result.matches as Array<{
          lineNumber: number;
          line: string;
          before: string[];
          after: string[];
        }>) {
          console.log(`\n--- line ${m.lineNumber} ---`);
          for (const b of m.before) console.log(`  ${b}`);
          console.log(`> ${m.line}`);
          for (const a of m.after) console.log(`  ${a}`);
        }
        if (result.truncated) console.log("\n... (truncated)");
      }
    } catch (err) {
      if (err instanceof SandboxViolation) {
        console.error(`contextcap query: sandbox violation: ${err.message}`);
        process.exit(2);
      }
      console.error(
        `contextcap query: ${err instanceof Error ? err.message : String(err)}`
      );
      process.exit(1);
    }
  });

program
  .command("rotate")
  .description("delete logs older than a TTL (default 24 hours)")
  .option("--max-age <hours>", "max age in hours", parseFloat)
  .option("--log-dir <path>", "log directory (default .contextcap/logs)")
  .option("--json", "emit the result as JSON")
  .action(async (opts: Record<string, unknown>) => {
    try {
      const result = await rotateAction({
        maxAgeHours: opts.maxAge as number | undefined,
        config: { logDir: opts.logDir as string | undefined },
      });
      if (opts.json) {
        console.log(JSON.stringify(result));
      } else {
        console.log(
          `scanned=${result.scanned} deleted=${result.deleted} remaining=${result.remaining}`
        );
        for (const p of result.deletedPaths) console.log(`  deleted: ${p}`);
        for (const e of result.errors) console.error(`  error: ${e.path}: ${e.error}`);
      }
    } catch (err) {
      console.error(
        `contextcap rotate: ${err instanceof Error ? err.message : String(err)}`
      );
      process.exit(1);
    }
  });

program.parseAsync().catch((err) => {
  console.error(err);
  process.exit(1);
});
