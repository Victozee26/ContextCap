/**
 * Path sandbox for the query interface.
 *
 * The query command MUST NEVER accept an arbitrary file path. An agent that's
 * been prompt-injected should not be able to read `.env` or `/etc/passwd` and
 * hand the contents back disguised as test output. Treat this as a security
 * boundary, not a nice-to-have.
 *
 * Only two kinds of input are accepted:
 *   1. a bare filename (e.g. "run-2026-01-01T00-00-00Z.log") — resolved
 *      against the log directory;
 *   2. the literal token "latest" — resolves to the newest log.
 *
 * Anything else (absolute paths, `..`, `~/...`, leading slashes) is rejected.
 */

import { resolve, basename, isAbsolute } from "node:path";
import { newestLogFile } from "../config/paths.js";

export type SandboxError =
  | { kind: "empty" }
  | { kind: "absolute" }
  | { kind: "homePrefix" }
  | { kind: "traversal" }
  | { kind: "notFound" }
  | { kind: "outsideLogDir"; resolved: string; logDir: string };

export class SandboxViolation extends Error {
  constructor(public readonly detail: SandboxError) {
    super(sandboxMessage(detail));
    this.name = "SandboxViolation";
  }
}

function sandboxMessage(e: SandboxError): string {
  switch (e.kind) {
    case "empty":
      return "no log id provided";
    case "absolute":
      return "absolute paths are not accepted; use a bare filename or 'latest'";
    case "homePrefix":
      return "home-dir paths ('~') are not accepted; use a bare filename or 'latest'";
    case "traversal":
      return "path traversal ('..') is not accepted";
    case "notFound":
      return "no log file found";
    case "outsideLogDir":
      return `resolved path is outside the log directory: ${e.resolved}`;
  }
}

/**
 * Resolve a user-supplied log id to an absolute path inside `logDir`.
 * Throws `SandboxViolation` on any attempt to escape the sandbox.
 */
export async function resolveLogId(
  logId: string | undefined,
  logDir: string
): Promise<string> {
  if (!logId || logId.trim() === "") throw new SandboxViolation({ kind: "empty" });

  if (logId === "latest") {
    const newest = await newestLogFile(logDir);
    if (!newest) throw new SandboxViolation({ kind: "notFound" });
    return newest;
  }

  if (isAbsolute(logId)) throw new SandboxViolation({ kind: "absolute" });

  if (logId.startsWith("~")) throw new SandboxViolation({ kind: "homePrefix" });

  // Reject any segment that escapes the directory.
  const clean = logId.replace(/^\.?\//, "");
  if (clean.includes("..")) throw new SandboxViolation({ kind: "traversal" });

  // Strip to basename so "foo/bar.log" can't probe subdirs.
  const target = resolve(logDir, basename(clean));
  const base = resolve(logDir);
  const withSep = base.endsWith("/") ? base : base + "/";
  if (target !== base && !target.startsWith(withSep)) {
    throw new SandboxViolation({ kind: "outsideLogDir", resolved: target, logDir: base });
  }

  return target;
}
