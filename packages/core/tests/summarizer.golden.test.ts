/**
 * Golden-file test — the spec's non-negotiable testing strategy.
 *
 * Feed the summarizer canned captured output, assert the summary matches the
 * golden file byte-for-byte. A context-saving tool that silently mangles a
 * failure summary is worse than no tool at all.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { summarize } from "../src/engine/summarizer.js";
import { loadGeneric } from "../src/adapters/loader.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(__dirname, "fixtures");
const GOLDEN = join(__dirname, "golden");

const FIXED_TIMESTAMP = "2026-01-01T00:00:00.000Z";
const FIXED_LOG = "/tmp/fake/run-2026-01-01T00-00-00-000Z.log";

function readFixture(name: string): string {
  return readFileSync(join(FIXTURES, name), "utf8");
}

function readGolden(name: string): string {
  return readFileSync(join(GOLDEN, name), "utf8");
}

describe("golden: summarizer output", () => {
  const adapter = loadGeneric();

  test("mixed jest-style output matches golden byte-for-byte", () => {
    const output = readFixture("mixed-jest-output.txt");
    const summary = summarize({
      command: "npm test",
      exitCode: 1,
      logFile: FIXED_LOG,
      output,
      adapter,
      generatedAt: FIXED_TIMESTAMP,
    });

    const actual = JSON.stringify(summary, null, 2) + "\n";
    const expected = readGolden("mixed-jest-summary.json");
    expect(actual).toBe(expected);
  });

  test("success output has no failures and counts the passes", () => {
    const output = readFixture("success-output.txt");
    const summary = summarize({
      command: "npm test",
      exitCode: 0,
      logFile: FIXED_LOG,
      output,
      adapter,
      generatedAt: FIXED_TIMESTAMP,
    });

    expect(summary.exitCode).toBe(0);
    expect(summary.failures).toEqual([]);
    expect(summary.truncated).toBe(false);
    expect(summary.counts).toEqual({ pass: 4, fail: 0, skip: 0 });
  });
});
