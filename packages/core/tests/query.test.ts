/**
 * Query search tests — regex search with context lines, plus the full
 * run -> query flow (integration of runner + logger + sandbox + search).
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { searchLog } from "../src/query/search.js";
import { resolveLogId } from "../src/query/sandbox.js";
import { runAction } from "../src/commands/run.js";
import { queryAction } from "../src/commands/query.js";
import { resolveConfig } from "../src/config/defaults.js";

let logDir: string;

beforeEach(() => {
  logDir = mkdtempSync(join(tmpdir(), "cc-query-"));
});

test("searchLog returns matches with surrounding context", async () => {
  const logFile = join(logDir, "ctx.log");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(
    logFile,
    ["alpha", "beta", "TARGET line", "gamma", "delta", "TARGET again"].join("\n")
  );
  const r = await searchLog(logFile, "TARGET", { contextLines: 1, flags: "i" });
  expect(r.matches).toHaveLength(2);
  expect(r.matches[0].line).toBe("TARGET line");
  expect(r.matches[0].before).toEqual(["beta"]);
  expect(r.matches[0].after).toEqual(["gamma"]);
  expect(r.matches[1].lineNumber).toBe(6);
});

test("searchLog caps matches and sets truncated", async () => {
  const logFile = join(logDir, "many.log");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(logFile, Array.from({ length: 50 }, (_, i) => `hit ${i}`).join("\n"));
  const r = await searchLog(logFile, "hit", { maxMatches: 5 });
  expect(r.matches).toHaveLength(5);
  expect(r.truncated).toBe(true);
});

test("searchLog throws on an invalid regex", async () => {
  const logFile = join(logDir, "bad.log");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(logFile, "x");
  await expect(searchLog(logFile, "(")).rejects.toThrow();
});

test("full flow: runAction writes a log that queryAction can search", async () => {
  // run a command that emits a failure-looking line
  const { summary } = await runAction(
    "printf 'FAIL src/a.test.js\\n2 passing, 1 failing\\n'",
    { config: { logDir } }
  );

  expect(summary.counts.fail).toBe(1);
  expect(summary.counts.pass).toBe(2);
  expect(summary.failures).toContain("FAIL src/a.test.js");

  // query the latest log
  const result = await queryAction({
    pattern: "FAIL",
    config: { logDir },
    contextLines: 0,
  });

  expect(result.kind).toBe("search");
  if (result.kind === "search") {
    expect(result.matches.length).toBeGreaterThanOrEqual(1);
  }
});

test("queryAction --summary re-emits the stored summary", async () => {
  await runAction("printf 'ok\\n'", { config: { logDir } });
  const result = await queryAction({ summary: true, config: { logDir } });
  expect(result.kind).toBe("summary");
  if (result.kind === "summary") {
    expect(result.summary).not.toBeNull();
    expect(result.summary?.version).toBe("1.0.0");
  }
});

test("sandbox + config: resolveLogId honours the configured log dir", async () => {
  await runAction("printf 'x\\n'", { config: { logDir } });
  const resolved = await resolveLogId("latest", resolveConfig({ logDir }).logDir);
  expect(resolved.startsWith(logDir)).toBe(true);
});
