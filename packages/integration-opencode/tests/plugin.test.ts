/**
 * Plugin wrapper tests — verifies the tool.execute.before hook plumbing
 * without a real opencode host. The hook must:
 *   - only act on the "bash" tool,
 *   - read args.command,
 *   - mutate output.args.command in place,
 *   - leave non-bash tools and missing commands untouched.
 */

import plugin from "../src/plugin.js";
import { rewriteCommand } from "../src/rewrite.js";

type ToolBeforeHook = NonNullable<
  Awaited<ReturnType<typeof plugin>>["tool.execute.before"]
>;

async function loadHook(options?: Record<string, unknown>): Promise<ToolBeforeHook> {
  const hooks = await plugin({} as never, options);
  return hooks["tool.execute.before"]!;
}

test("rewrites a bash command via the hook", async () => {
  const hook = await loadHook();
  const output = { args: { command: "npm test" } };
  await hook({ tool: "bash", sessionID: "s", callID: "c" }, output);
  expect(output.args.command).toBe(rewriteCommand("npm test"));
});

test("leaves non-bash tools untouched", async () => {
  const hook = await loadHook();
  const output = { args: { command: "npm test" } };
  await hook({ tool: "edit", sessionID: "s", callID: "c" }, output);
  expect(output.args.command).toBe("npm test");
});

test("does not double-wrap a contextcap command", async () => {
  const hook = await loadHook();
  const output = { args: { command: "contextcap query --pattern x" } };
  await hook({ tool: "bash", sessionID: "s", callID: "c" }, output);
  expect(output.args.command).toBe("contextcap query --pattern x");
});

test("passes plugin options through to the rewrite logic", async () => {
  const hook = await loadHook({ include: ["jest"] });
  const wrapped = { args: { command: "jest" } };
  const skipped = { args: { command: "npm run build" } };
  await hook({ tool: "bash", sessionID: "s", callID: "c" }, wrapped);
  await hook({ tool: "bash", sessionID: "s", callID: "c" }, skipped);
  expect(wrapped.args.command).toBe('contextcap run "jest"');
  expect(skipped.args.command).toBe("npm run build");
});

test("tolerates a missing command field", async () => {
  const hook = await loadHook();
  const output = { args: {} };
  await expect(
    hook({ tool: "bash", sessionID: "s", callID: "c" }, output)
  ).resolves.toBeUndefined();
  expect(output.args).toEqual({});
});

test("tolerates a non-string command field", async () => {
  const hook = await loadHook();
  const output = { args: { command: 42 } };
  await hook({ tool: "bash", sessionID: "s", callID: "c" }, output);
  expect(output.args.command).toBe(42);
});
