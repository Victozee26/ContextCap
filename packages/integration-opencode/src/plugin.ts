/**
 * OpenCode plugin for ContextCap.
 *
 * A thin `tool.execute.before` hook that rewrites bash tool calls to route
 * through the ContextCap core engine. All rewrite logic lives in rewrite.ts;
 * this file is only the host glue.
 *
 * Install in opencode.json:
 *   "plugin": [["@contextcap/integration-opencode", { "include": ["test", "jest"] }]]
 *
 * Options (all optional):
 *   binary    — path to the contextcap binary (default "contextcap")
 *   include   — only wrap commands containing one of these substrings
 *   exclude   — never wrap commands starting with these (default ["contextcap"])
 *   extraArgs — extra args for `contextcap run` (e.g. ["--json"])
 */

import type { Plugin, PluginOptions, Hooks } from "@opencode-ai/plugin";
import { rewriteCommand, type RewriteOptions } from "./rewrite.js";

export { rewriteCommand, type RewriteOptions } from "./rewrite.js";

const DEFAULTS: RewriteOptions = {
  exclude: ["contextcap"],
};

function coerceOptions(options?: PluginOptions): RewriteOptions {
  if (!options) return { ...DEFAULTS };
  const out: RewriteOptions = {};
  if (typeof options.binary === "string") out.binary = options.binary;
  if (Array.isArray(options.include)) out.include = options.include.filter((x): x is string => typeof x === "string");
  if (Array.isArray(options.exclude)) out.exclude = options.exclude.filter((x): x is string => typeof x === "string");
  if (Array.isArray(options.extraArgs)) out.extraArgs = options.extraArgs.filter((x): x is string => typeof x === "string");
  return { ...DEFAULTS, ...out };
}

const plugin: Plugin = async (_input, options) => {
  const opts = coerceOptions(options);

  const hooks: Hooks = {
    "tool.execute.before": async (input, output) => {
      // Only rewrite the bash tool — never touch other tools.
      if (input.tool !== "bash") return;
      const args = output.args as { command?: unknown } | undefined;
      const command = args?.command;
      if (typeof command !== "string") return;

      const rewritten = rewriteCommand(command, opts);
      if (rewritten !== null) {
        output.args = { ...args, command: rewritten };
      }
    },
  };

  return hooks;
};

export default plugin;
