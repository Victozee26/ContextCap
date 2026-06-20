/**
 * Rewrite-logic tests. The pure function is the only place that owns logic;
 * the plugin wrapper is verified separately for hook plumbing.
 */

import { rewriteCommand } from "../src/rewrite.js";

test("wraps a plain command in `contextcap run \"...\"`", () => {
  expect(rewriteCommand("npm test")).toBe('contextcap run "npm test"');
});

test("preserves the command verbatim inside the quotes", () => {
  expect(rewriteCommand("jest --config foo.json")).toBe(
    'contextcap run "jest --config foo.json"'
  );
});

test("escapes inner double quotes", () => {
  expect(rewriteCommand('echo "hi"')).toBe('contextcap run "echo \\"hi\\""');
});

test("returns null for an empty command", () => {
  expect(rewriteCommand("")).toBeNull();
  expect(rewriteCommand("   ")).toBeNull();
});

test("does NOT double-wrap an already-prefixed contextcap command", () => {
  expect(rewriteCommand("contextcap query --pattern foo")).toBeNull();
  expect(rewriteCommand("contextcap run \"jest\"")).toBeNull();
});

test("respects a custom exclude list", () => {
  expect(rewriteCommand("npm test", { exclude: ["npm"] })).toBeNull();
  expect(rewriteCommand("jest", { exclude: ["npm"] })).toBe(
    'contextcap run "jest"'
  );
});

test("respects an include list (only wrap matching commands)", () => {
  const opts = { include: ["test", "jest", "pytest"] };
  expect(rewriteCommand("jest", opts)).toBe('contextcap run "jest"');
  expect(rewriteCommand("npm run build", opts)).toBeNull();
});

test("include + exclude together: exclude wins for contextcap", () => {
  const opts = { include: ["test"], exclude: ["contextcap"] };
  expect(rewriteCommand("contextcap query --pattern test", opts)).toBeNull();
  expect(rewriteCommand("npm test", opts)).toBe('contextcap run "npm test"');
});

test("extraArgs are inserted after `run`", () => {
  expect(rewriteCommand("jest", { extraArgs: ["--json"] })).toBe(
    'contextcap run --json "jest"'
  );
});

test("custom binary is used", () => {
  expect(rewriteCommand("jest", { binary: "/usr/local/bin/contextcap" })).toBe(
    '/usr/local/bin/contextcap run "jest"'
  );
});

test("trims leading/trailing whitespace before deciding", () => {
  expect(rewriteCommand("  npm test  ")).toBe('contextcap run "npm test"');
});
