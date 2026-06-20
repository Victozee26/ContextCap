/**
 * Adapter type definitions.
 *
 * Adapters are PURE DATA — a JSON object matching `AdapterDefinition`. The core
 * engine never executes adapter code. See docs/ADAPTER_CONTRACT.md.
 */

export interface AdapterPattern {
  /** A JavaScript-flavoured regex source string (no delimiters). */
  regex: string;
  /** Regex flags. Defaults to "" (case-sensitive). Use "i" for case-insensitive. */
  flags?: string;
  /** 1-indexed capture group to read as the value. Default: 0 (whole match). */
  captureGroup?: number;
  /** Truncate the extracted value to this many characters. */
  maxLength?: number;
}

export interface AdapterOptions {
  /** Max number of failure excerpts to keep. Default: 10. */
  maxFailureExcerpts?: number;
  /** Lines of context around each failure line. Default: 0. */
  failureContextLines?: number;
}

export interface AdapterDefinition {
  /** Adapter schema version. Lets the loader reject/retry on mismatch. */
  schemaVersion: string;
  /** Stable adapter name, lowercase, kebab-case. */
  name: string;
  /** Short human description. */
  description?: string;
  patterns: {
    failureLine?: AdapterPattern;
    passLine?: AdapterPattern;
    skipLine?: AdapterPattern;
    reason?: AdapterPattern;
  };
  counters?: {
    pass?: AdapterPattern;
    fail?: AdapterPattern;
    skip?: AdapterPattern;
  };
  options?: AdapterOptions;
}

/** A compiled adapter, ready to apply to output. Built by the loader. */
export interface CompiledAdapter {
  name: string;
  patterns: {
    failureLine?: CompiledPattern;
    passLine?: CompiledPattern;
    skipLine?: CompiledPattern;
    reason?: CompiledPattern;
  };
  counters: {
    pass?: CompiledPattern;
    fail?: CompiledPattern;
    skip?: CompiledPattern;
  };
  options: Required<AdapterOptions>;
}

export interface CompiledPattern {
  regex: RegExp;
  captureGroup: number;
  maxLength?: number;
}
