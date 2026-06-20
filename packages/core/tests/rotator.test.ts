/**
 * Rotator tests — TTL-based deletion, scoped to the log directory.
 */

import { mkdtempSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { rotateLogs } from "../src/engine/rotator.js";
import { rotateAction } from "../src/commands/rotate.js";

function makeOld(dir: string, name: string, ageHours: number): string {
  const p = join(dir, name);
  writeFileSync(p, "old\n");
  const ms = Date.now() - ageHours * 60 * 60 * 1000;
  utimesSync(p, new Date(ms), new Date(ms));
  return p;
}

test("deletes logs older than the TTL, keeps newer ones", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-rot-"));
  const old1 = makeOld(dir, "old1.log", 48);
  const old2 = makeOld(dir, "old2.log", 30);
  const fresh = join(dir, "fresh.log");
  writeFileSync(fresh, "fresh\n");

  const r = await rotateLogs(dir, 24);
  expect(r.scanned).toBe(3);
  expect(r.deleted).toBe(2);
  expect(r.remaining).toBe(1);
  expect(r.deletedPaths.sort()).toEqual([old1, old2].sort());
});

test("rotateAction uses config rotationHours default when omitted", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-rot-"));
  makeOld(dir, "old.log", 100);
  const r = await rotateAction({ config: { logDir: dir, rotationHours: 24 } });
  expect(r.deleted).toBe(1);
});

test("deleting a sidecar meta file is best-effort (no error if missing)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-rot-"));
  const old = makeOld(dir, "old.log", 48);
  writeFileSync(old + ".meta.json", "{}");
  const r = await rotateLogs(dir, 24);
  expect(r.deleted).toBe(1);
  expect(r.errors).toHaveLength(0);
});

test("no logs => scanned 0, deleted 0", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-rot-"));
  const r = await rotateLogs(dir, 24);
  expect(r.scanned).toBe(0);
  expect(r.deleted).toBe(0);
});
