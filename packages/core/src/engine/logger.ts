/**
 * Log file reader + sidecar metadata.
 *
 * The log file itself is pure raw command output (faithful capture — no
 * injected headers). A small `.meta.json` sidecar sits next to it carrying the
 * command, exit code, timestamp, and the summary the engine produced. This lets
 * `query --summary` re-emit a summary without re-running the adapter.
 */

import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { SummaryContract } from "../output/contract.js";

/** Path to the sidecar metadata file for a given log file. */
export function metaPathFor(logFile: string): string {
  return join(dirname(logFile), `${basename(logFile)}.meta.json`);
}

export interface LogMeta {
  command: string;
  exitCode: number;
  logFile: string;
  generatedAt: string;
  summary: SummaryContract;
}

/** Write the sidecar metadata next to a log file. */
export async function writeMeta(logFile: string, meta: LogMeta): Promise<void> {
  await writeFile(metaPathFor(logFile), JSON.stringify(meta, null, 2), "utf8");
}

/** Read the sidecar metadata for a log file, or null if missing. */
export async function readMeta(logFile: string): Promise<LogMeta | null> {
  const p = metaPathFor(logFile);
  if (!existsSync(p)) return null;
  const raw = await readFile(p, "utf8");
  try {
    return JSON.parse(raw) as LogMeta;
  } catch {
    return null;
  }
}

/** Read the full raw content of a log file. */
export async function readLogContent(logFile: string): Promise<string> {
  return readFile(logFile, "utf8");
}
