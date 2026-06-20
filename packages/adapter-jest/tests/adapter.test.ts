/**
 * Jest adapter tests — proves a third-party pure-data adapter loads via the
 * core loader and produces correct summaries. Also serves as the contributor
 * template's acceptance test.
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { loadAdapter } from "../../core/src/adapters/loader.js";
import { summarize } from "../../core/src/engine/summarizer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ADAPTER_PATH = join(__dirname, "..", "src", "adapter.json");
const FIXTURE = join(
  __dirname,
  "..",
  "..",
  "core",
  "tests",
  "fixtures",
  "mixed-jest-output.txt"
);

test("the jest adapter file matches the documented schema", () => {
  const raw = JSON.parse(readFileSync(ADAPTER_PATH, "utf8"));
  expect(raw.schemaVersion).toBe("1.0");
  expect(raw.name).toBe("jest");
  expect(raw.patterns.failureLine).toBeDefined();
  expect(raw.counters?.pass).toBeDefined();
});

test("loadAdapter loads the jest adapter (not the generic fallback)", () => {
  const a = loadAdapter(ADAPTER_PATH);
  expect(a.name).toBe("jest");
  expect(a.patterns.failureLine?.regex).toBeInstanceOf(RegExp);
});

test("jest adapter extracts counts and failures from mixed Jest output", () => {
  const output = readFileSync(FIXTURE, "utf8");
  const a = loadAdapter(ADAPTER_PATH);
  const s = summarize({
    command: "jest",
    exitCode: 1,
    logFile: "/tmp/fake/jest.log",
    output,
    adapter: a,
    generatedAt: "2026-01-01T00:00:00.000Z",
  });
  expect(s.counts).toEqual({ pass: 2, fail: 2, skip: 6 });
  expect(s.failures.length).toBeGreaterThan(0);
  expect(s.failures.some((f) => f.includes("FAIL"))).toBe(true);
});
