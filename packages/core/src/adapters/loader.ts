/**
 * Adapter loader: reads a pure-data adapter JSON, validates its shape, compiles
 * regexes once, and returns a `CompiledAdapter`.
 *
 * On any problem (file missing, bad JSON, unsupported schemaVersion, invalid
 * regex) the loader falls back to the built-in generic adapter and emits a
 * warning — it never throws, because the engine must stay runnable.
 */

import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  type AdapterDefinition,
  type AdapterPattern,
  type CompiledAdapter,
  type CompiledPattern,
} from "./types.js";
import {
  DEFAULT_MAX_FAILURE_EXCERPTS,
  SUPPORTED_ADAPTER_SCHEMA_VERSIONS,
} from "../config/defaults.js";

const BUILTIN_GENERIC_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "adapters",
  "generic.json"
);

/** Compile a single pattern, or return undefined on invalid regex. */
function compilePattern(p: AdapterPattern | undefined): CompiledPattern | undefined {
  if (!p || !p.regex) return undefined;
  try {
    return {
      regex: new RegExp(p.regex, p.flags ?? ""),
      captureGroup: p.captureGroup ?? 0,
      maxLength: p.maxLength,
    };
  } catch {
    return undefined;
  }
}

/** Read + JSON.parse an adapter file. Throws on IO / parse error. */
function readAdapterFile(path: string): AdapterDefinition {
  const raw = readFileSync(path, "utf8");
  const obj = JSON.parse(raw) as unknown;
  if (typeof obj !== "object" || obj === null) {
    throw new Error(`adapter at ${path} is not a JSON object`);
  }
  return obj as AdapterDefinition;
}

function compile(def: AdapterDefinition): CompiledAdapter {
  return {
    name: def.name,
    patterns: {
      failureLine: compilePattern(def.patterns?.failureLine),
      passLine: compilePattern(def.patterns?.passLine),
      skipLine: compilePattern(def.patterns?.skipLine),
      reason: compilePattern(def.patterns?.reason),
    },
    counters: {
      pass: compilePattern(def.counters?.pass),
      fail: compilePattern(def.counters?.fail),
      skip: compilePattern(def.counters?.skip),
    },
    options: {
      maxFailureExcerpts:
        def.options?.maxFailureExcerpts ?? DEFAULT_MAX_FAILURE_EXCERPTS,
      failureContextLines: def.options?.failureContextLines ?? 0,
    },
  };
}

/**
 * Load an adapter from `path`. Falls back to the built-in generic adapter on
 * any error, logging a warning to `stderr`.
 */
export function loadAdapter(path?: string): CompiledAdapter {
  if (path) {
    try {
      const def = readAdapterFile(resolve(path));
      if (!SUPPORTED_ADAPTER_SCHEMA_VERSIONS.includes(def.schemaVersion)) {
        console.error(
          `contextcap: adapter "${def.name ?? path}" has unsupported ` +
            `schemaVersion "${def.schemaVersion}"; falling back to generic.`
        );
        return loadGeneric();
      }
      return compile(def);
    } catch (err) {
      console.error(
        `contextcap: failed to load adapter from ${path}: ` +
          `${err instanceof Error ? err.message : String(err)}; ` +
          `falling back to generic.`
      );
      return loadGeneric();
    }
  }
  return loadGeneric();
}

/** Load the built-in generic adapter. Used as the final fallback. */
export function loadGeneric(): CompiledAdapter {
  return compile(readAdapterFile(BUILTIN_GENERIC_PATH));
}
