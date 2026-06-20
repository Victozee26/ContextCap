/**
 * Pure command-rewrite logic for the OpenCode integration.
 *
 * Extracted from the plugin hook so it can be unit-tested without spinning up
 * an opencode host. The plugin wrapper (plugin.ts) is a thin adapter around
 * this function — it owns no logic of its own.
 *
 * Layer 3 rule: this function may ONLY rewrite `<cmd>` to
 * `contextcap run "<cmd>"` (plus optional flags). It must NOT parse test
 * output, decide what counts as a failure, or touch the log file.
 */

export interface RewriteOptions {
  /** Path to the contextcap binary. Default "contextcap". */
  binary?: string;
  /**
   * If set, only commands containing one of these substrings are wrapped.
   * Useful to limit wrapping to test commands (e.g. ["test", "jest", "pytest"]).
   * Default: wrap everything that isn't excluded.
   */
  include?: string[];
  /**
   * Never wrap commands starting with any of these substrings.
   * Default ["contextcap"] — prevents double-wrapping when the agent itself
   * runs `contextcap query` to fetch more detail.
   */
  exclude?: string[];
  /** Extra args appended to `contextcap run` (e.g. ["--json"]). */
  extraArgs?: string[];
}

export const DEFAULT_REWRITE_OPTIONS: Required<Omit<RewriteOptions, "include" | "extraArgs">> & {
  include: string[];
  extraArgs: string[];
} = {
  binary: "contextcap",
  include: [],
  exclude: ["contextcap"],
  extraArgs: [],
};

/**
 * Rewrite a bash command string to route through the ContextCap core engine.
 * Returns the rewritten command, or `null` if the command should be left as-is.
 */
export function rewriteCommand(
  command: string,
  opts: RewriteOptions = {}
): string | null {
  const cmd = command.trim();
  if (cmd === "") return null;

  const exclude = opts.exclude ?? DEFAULT_REWRITE_OPTIONS.exclude;
  if (exclude.some((e) => cmd.startsWith(e))) return null;

  const include = opts.include ?? DEFAULT_REWRITE_OPTIONS.include;
  if (include.length > 0 && !include.some((p) => cmd.includes(p))) return null;

  const binary = opts.binary ?? DEFAULT_REWRITE_OPTIONS.binary;
  const extra = opts.extraArgs ?? DEFAULT_REWRITE_OPTIONS.extraArgs;
  const extraStr = extra.length > 0 ? extra.join(" ") + " " : "";

  // Double-quote the original command, escaping inner double quotes.
  const escaped = cmd.replace(/"/g, '\\"');
  return `${binary} run ${extraStr}"${escaped}"`;
}
