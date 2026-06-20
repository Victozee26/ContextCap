/**
 * Log rotation: delete logs older than a configurable TTL.
 *
 * Operates only inside the configured log directory — never accepts an
 * arbitrary path. This is part of the same sandbox boundary as query mode.
 */

import { unlink, stat } from "node:fs/promises";
import { listLogFiles } from "../config/paths.js";

export interface RotationResult {
  scanned: number;
  deleted: number;
  remaining: number;
  /** Paths that were deleted. */
  deletedPaths: string[];
  /** Paths that could not be deleted (with errors). */
  errors: Array<{ path: string; error: string }>;
}

/**
 * Delete log files (and their sidecar `.meta.json`) older than `maxAgeHours`.
 * Returns a summary of what happened.
 */
export async function rotateLogs(
  logDir: string,
  maxAgeHours: number
): Promise<RotationResult> {
  const files = await listLogFiles(logDir);
  const cutoffMs = Date.now() - maxAgeHours * 60 * 60 * 1000;

  const result: RotationResult = {
    scanned: files.length,
    deleted: 0,
    remaining: 0,
    deletedPaths: [],
    errors: [],
  };

  for (const f of files) {
    if (f.mtimeMs <= cutoffMs) {
      try {
        await unlink(f.path);
        result.deletedPaths.push(f.path);
        result.deleted++;
        // Best-effort sidecar cleanup; ignore missing.
        const sidecar = f.path + ".meta.json";
        await unlink(sidecar).catch(() => {});
      } catch (err) {
        result.errors.push({
          path: f.path,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    } else {
      result.remaining++;
    }
  }

  return result;
}
