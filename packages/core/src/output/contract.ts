/**
 * Output Contract — the versioned summary the engine prints.
 *
 * This is a PUBLIC API. See docs/OUTPUT_CONTRACT.md. Any breaking change here
 * triggers a major version bump under semver.
 */

export const OUTPUT_CONTRACT_VERSION = "1.0.0" as const;

/**
 * Machine-readable summary. Printed as a single JSON object when `--json` is set.
 * Integrations parse this form; the human-readable text form is NOT stable.
 */
export interface SummaryContract {
  /** Contract version, semver. Bumped only on breaking change. */
  version: typeof OUTPUT_CONTRACT_VERSION;

  /** The command string that was run, exactly as passed. */
  command: string;

  /** The real exit code of the wrapped command (NOT the engine's own exit code). */
  exitCode: number;

  /** Absolute path to the full log file on disk. */
  logFile: string;

  /** Pass/fail/skip counts. `null` means the adapter couldn't extract a count. */
  counts: {
    pass: number | null;
    fail: number | null;
    skip: number | null;
  };

  /** Capped list of failure excerpts. Never uncapped — that defeats the tool. */
  failures: string[];

  /** True if `failures` was truncated because more matches existed than the cap. */
  truncated: boolean;

  /** ISO-8601 timestamp the run completed. */
  generatedAt: string;
}

/**
 * Human-readable text summary. NOT a stable contract — only the JSON form is.
 * Rendered for direct human use; integrations must use `--json`.
 */
export function formatSummaryText(s: SummaryContract): string {
  const counts = [
    `pass=${s.counts.pass ?? "?"}`,
    `fail=${s.counts.fail ?? "?"}`,
    `skip=${s.counts.skip ?? "?"}`,
  ].join(" ");

  const lines: string[] = [
    `ContextCap summary (exit ${s.exitCode})  ${counts}`,
    `log: ${s.logFile}`,
  ];

  if (s.failures.length > 0) {
    lines.push("", "failures:");
    for (const f of s.failures) {
      lines.push(`  - ${f}`);
    }
    if (s.truncated) {
      lines.push("  ... (truncated, see log for the rest)");
    }
  } else if (s.exitCode === 0) {
    lines.push("", "no failures detected.");
  } else {
    lines.push("", "non-zero exit but no failure lines matched the adapter.");
  }

  return lines.join("\n");
}
