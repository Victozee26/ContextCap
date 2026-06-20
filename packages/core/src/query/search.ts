/**
 * Query search: find pattern matches in a log file and return N lines of
 * context around each. Operates only on a path that has already passed the
 * sandbox check.
 */

import { readLogContent } from "../engine/logger.js";

export interface QueryMatch {
  /** 1-indexed line number of the match. */
  lineNumber: number;
  /** The matched line. */
  line: string;
  /** Lines of context before the match. */
  before: string[];
  /** Lines of context after the match. */
  after: string[];
}

export interface QueryResult {
  logFile: string;
  pattern: string;
  matches: QueryMatch[];
  /** True if matches were capped. */
  truncated: boolean;
}

/** Max matches returned in one query, to keep the response bounded. */
const DEFAULT_MAX_MATCHES = 20;

export interface SearchOptions {
  /** Regex flags. Default "i". */
  flags?: string;
  /** Lines of context before/after each match. Default 0. */
  contextLines?: number;
  /** Max matches to return. Default 20. */
  maxMatches?: number;
}

/**
 * Search a log file for `pattern`, returning matches with context.
 * Throws if the regex is invalid.
 */
export async function searchLog(
  logFile: string,
  pattern: string,
  opts: SearchOptions = {}
): Promise<QueryResult> {
  const flags = opts.flags ?? "i";
  const contextLines = opts.contextLines ?? 0;
  const maxMatches = opts.maxMatches ?? DEFAULT_MAX_MATCHES;

  const regex = new RegExp(pattern, flags);
  const content = await readLogContent(logFile);
  const lines = content.split(/\r?\n/);

  const matches: QueryMatch[] = [];
  let truncated = false;

  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) {
      if (matches.length >= maxMatches) {
        truncated = true;
        break;
      }
      const before = lines.slice(Math.max(0, i - contextLines), i);
      const after = lines.slice(i + 1, i + 1 + contextLines);
      matches.push({
        lineNumber: i + 1,
        line: lines[i],
        before,
        after,
      });
    }
  }

  return { logFile, pattern, matches, truncated };
}
