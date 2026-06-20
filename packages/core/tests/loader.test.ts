/**
 * Adapter loader tests — pure-data loading + safe fallback.
 */

import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadAdapter, loadGeneric } from "../src/adapters/loader.js";
import { SUPPORTED_ADAPTER_SCHEMA_VERSIONS } from "../src/config/defaults.js";

test("the built-in generic adapter loads and compiles", () => {
  const a = loadGeneric();
  expect(a.name).toBe("generic");
  expect(a.patterns.failureLine?.regex).toBeInstanceOf(RegExp);
  expect(a.options.maxFailureExcerpts).toBeGreaterThan(0);
});

test("loadAdapter(undefined) returns the generic adapter", () => {
  expect(loadAdapter(undefined).name).toBe("generic");
});

test("loadAdapter loads a valid custom adapter file", () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-loader-"));
  const path = join(dir, "custom.json");
  writeFileSync(
    path,
    JSON.stringify({
      schemaVersion: "1.0",
      name: "custom-runner",
      patterns: {
        failureLine: { regex: "^FAIL\\s+(.+)$", captureGroup: 1 },
      },
      counters: {
        pass: { regex: "(\\d+)\\s+pass", captureGroup: 1 },
      },
    })
  );
  const a = loadAdapter(path);
  expect(a.name).toBe("custom-runner");
  expect(a.counters.pass?.regex).toBeInstanceOf(RegExp);
});

test("loadAdapter falls back to generic on a missing file", () => {
  const original = console.error;
  console.error = () => {};
  try {
    const a = loadAdapter(join(tmpdir(), "definitely-missing.json"));
    expect(a.name).toBe("generic");
  } finally {
    console.error = original;
  }
});

test("loadAdapter falls back to generic on invalid JSON", () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-loader-"));
  const path = join(dir, "bad.json");
  writeFileSync(path, "{ not valid json");
  const original = console.error;
  console.error = () => {};
  try {
    const a = loadAdapter(path);
    expect(a.name).toBe("generic");
  } finally {
    console.error = original;
  }
});

test("loadAdapter falls back to generic on unsupported schemaVersion", () => {
  const dir = mkdtempSync(join(tmpdir(), "cc-loader-"));
  const path = join(dir, "future.json");
  writeFileSync(
    path,
    JSON.stringify({
      schemaVersion: "99.0",
      name: "future",
      patterns: {},
    })
  );
  const original = console.error;
  console.error = () => {};
  try {
    const a = loadAdapter(path);
    expect(a.name).toBe("generic");
  } finally {
    console.error = original;
  }
});

test("supported schema versions include 1.0", () => {
  expect(SUPPORTED_ADAPTER_SCHEMA_VERSIONS).toContain("1.0");
});
