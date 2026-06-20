/**
 * Sandbox tests — the query interface security boundary.
 *
 * The query command must never accept an arbitrary file path. These cases
 * assert that every escape attempt is rejected with a SandboxViolation.
 */

import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { resolveLogId, SandboxViolation } from "../src/query/sandbox.js";

let logDir: string;

beforeEach(() => {
  logDir = mkdtempSync(join(tmpdir(), "cc-sandbox-"));
  writeFileSync(join(logDir, "run-latest.log"), "line\n");
});

test("'latest' resolves to the newest log file", async () => {
  const p = await resolveLogId("latest", logDir);
  expect(p).toBe(join(logDir, "run-latest.log"));
});

test("a bare filename resolves inside the log dir", async () => {
  const p = await resolveLogId("run-latest.log", logDir);
  expect(p).toBe(join(logDir, "run-latest.log"));
});

test("absolute paths are rejected", async () => {
  await expect(resolveLogId("/etc/passwd", logDir)).rejects.toMatchObject({
    name: "SandboxViolation",
    detail: { kind: "absolute" },
  });
});

test("'..' traversal is rejected", async () => {
  await expect(
    resolveLogId("../../../etc/passwd", logDir)
  ).rejects.toMatchObject({
    name: "SandboxViolation",
    detail: { kind: "traversal" },
  });
});

test("home-dir paths are rejected", async () => {
  await expect(resolveLogId("~/secret.env", logDir)).rejects.toMatchObject({
    name: "SandboxViolation",
    detail: { kind: "homePrefix" },
  });
});

test("empty input is rejected", async () => {
  await expect(resolveLogId("", logDir)).rejects.toMatchObject({
    name: "SandboxViolation",
    detail: { kind: "empty" },
  });
});

test("'latest' with no logs is rejected as notFound", async () => {
  const empty = mkdtempSync(join(tmpdir(), "cc-empty-"));
  await expect(resolveLogId("latest", empty)).rejects.toMatchObject({
    name: "SandboxViolation",
    detail: { kind: "notFound" },
  });
});

test("a subdirectory filename is collapsed to its basename (no subdir probing)", async () => {
  // Even if someone passes foo/bar.log, we only accept the basename.
  const p = await resolveLogId("foo/run-latest.log", logDir);
  expect(p).toBe(join(logDir, "run-latest.log"));
});

test("SandboxViolation is an Error subclass", () => {
  const e = new SandboxViolation({ kind: "empty" });
  expect(e).toBeInstanceOf(Error);
  expect(e.name).toBe("SandboxViolation");
});
