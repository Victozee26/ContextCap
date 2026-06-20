/**
 * Configuration defaults and resolution.
 *
 * The core engine has zero hardcoded paths of consequence — everything flows
 * through here so callers (CLI, future server, tests) share one source of truth.
 */

import { homedir } from "node:os";
import { resolve } from "node:path";

/** Default project-local log directory (hidden). */
export const DEFAULT_LOG_DIR_NAME = ".contextcap/logs";

/** Default TTL for log rotation, in hours. */
export const DEFAULT_ROTATION_HOURS = 24;

/** Default cap on the number of failure excerpts kept in a summary. */
export const DEFAULT_MAX_FAILURE_EXCERPTS = 10;

/** Default lines of context around a query match. */
export const DEFAULT_QUERY_CONTEXT_LINES = 0;

/** Supported adapter schema versions. */
export const SUPPORTED_ADAPTER_SCHEMA_VERSIONS = ["1.0"];

export interface CoreConfig {
  /** Absolute path to the log directory. */
  logDir: string;
  /** Max age in hours before a log is eligible for rotation. */
  rotationHours: number;
  /** Max failure excerpts kept in a summary. */
  maxFailureExcerpts: number;
  /** Default context lines around a query match. */
  queryContextLines: number;
}

/**
 * Build a resolved config from partial overrides.
 * `cwd` is used to resolve a relative log dir; it defaults to process.cwd().
 */
export function resolveConfig(
  overrides: Partial<CoreConfig> = {},
  cwd: string = process.cwd()
): CoreConfig {
  const logDirRaw = overrides.logDir ?? DEFAULT_LOG_DIR_NAME;
  const logDir =
    logDirRaw.startsWith("~")
      ? resolve(homedir(), logDirRaw.slice(2))
      : resolve(cwd, logDirRaw);

  return {
    logDir,
    rotationHours: overrides.rotationHours ?? DEFAULT_ROTATION_HOURS,
    maxFailureExcerpts:
      overrides.maxFailureExcerpts ?? DEFAULT_MAX_FAILURE_EXCERPTS,
    queryContextLines:
      overrides.queryContextLines ?? DEFAULT_QUERY_CONTEXT_LINES,
  };
}
