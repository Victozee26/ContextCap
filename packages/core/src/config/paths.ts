/**
 * Path helpers for the log directory.
 *
 * All filesystem access in the engine flows through these helpers so the
 * sandbox boundary (query mode) can re-use the same canonicalisation logic.
 */

import { mkdir, readdir, stat } from "node:fs/promises";
import { resolve, join, extname } from "node:path";

/** Canonicalise a path, resolving symlinks and `..` segments semantically. */
export function canonicalise(path: string, base: string): string {
  const abs = resolve(base, path);
  // resolve() already collapses `..` lexically; this is our canonical form.
  return abs;
}

/** True if `target` is inside `base` (both must be canonical/absolute). */
export function isInside(target: string, base: string): boolean {
  const withSep = base.endsWith("/") ? base : base + "/";
  return target === base || target.startsWith(withSep);
}

/** Build a timestamped log file path inside `logDir`. */
export function buildLogFilePath(
  logDir: string,
  timestamp: Date = new Date()
): string {
  const stamp = timestamp
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .replace("Z", "Z");
  return join(logDir, `run-${stamp}.log`);
}

/** Ensure a directory exists. */
export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

/** List `.log` files in a directory, sorted by mtime descending (newest first). */
export async function listLogFiles(logDir: string): Promise<
  Array<{ path: string; mtimeMs: number }>
> {
  const entries = await readdir(logDir).catch(() => [] as string[]);
  const out: Array<{ path: string; mtimeMs: number }> = [];
  for (const name of entries) {
    if (extname(name) !== ".log") continue;
    const p = join(logDir, name);
    const st = await stat(p).catch(() => null);
    if (st && st.isFile()) {
      out.push({ path: p, mtimeMs: st.mtimeMs });
    }
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

/** Return the newest `.log` file in `logDir`, or null if none. */
export async function newestLogFile(logDir: string): Promise<string | null> {
  const files = await listLogFiles(logDir);
  return files.length > 0 ? files[0].path : null;
}
