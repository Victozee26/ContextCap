/**
 * Runner tests — exit-code preservation is the spec's single biggest concern.
 *
 * "pipe-related exit code loss is the single most common bug in tools like
 * this." These cases pin down that the REAL exit code comes back faithfully.
 */

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommand } from "../src/engine/runner.js";

let logDir: string;

beforeEach(() => {
  logDir = mkdtempSync(join(tmpdir(), "cc-runner-"));
});

test("exit code 0 is preserved", async () => {
  const r = await runCommand("true", join(logDir, "ok.log"));
  expect(r.exitCode).toBe(0);
});

test("a specific non-zero exit code is preserved exactly", async () => {
  const r = await runCommand("exit 42", join(logDir, "code42.log"));
  expect(r.exitCode).toBe(42);
});

test("stdout is captured", async () => {
  const r = await runCommand("printf 'hello'", join(logDir, "out.log"));
  expect(r.stdout).toBe("hello");
  expect(r.exitCode).toBe(0);
});

test("stderr is captured separately", async () => {
  const r = await runCommand("printf 'boom' 1>&2", join(logDir, "err.log"));
  expect(r.stderr).toBe("boom");
  expect(r.stdout).toBe("");
});

test("full combined output is written to the log file", async () => {
  const logFile = join(logDir, "combined.log");
  await runCommand("printf 'out'; printf 'err' 1>&2", logFile);
  const { readFileSync } = await import("node:fs");
  const content = readFileSync(logFile, "utf8");
  expect(content).toContain("out");
  expect(content).toContain("err");
});

test("command-not-found yields a non-zero exit code (does not throw)", async () => {
  const r = await runCommand(
    "this-command-does-not-exist-anywhere-xyz123",
    join(logDir, "missing.log")
  );
  expect(r.exitCode).not.toBe(0);
});

test("signal kill maps to the 128+signal form", async () => {
  // Spawn a sleep and SIGTERM the child via a self-kill trick: have the
  // command discover its own PID and send SIGTERM after a moment.
  const logFile = join(logDir, "signal.log");
  const r = await runCommand(
    "kill -TERM $$ ; sleep 1",
    logFile
  );
  // 128 + SIGTERM(15) = 143
  expect(r.exitCode).toBe(143);
});
