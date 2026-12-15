import assert from "node:assert/strict";
import { test } from "node:test";

import { Catalog, MessageProcessor } from "@a2ui/web_core";

import { createErrorLoopGuard } from "../../src/mcp-apps/error-loop.js";
import { toolCallFor } from "../../src/mcp-apps/tools.js";

/** A response that fails integrity checks, so applying it makes web_core emit another `error`. */
const invalidResponse = [{ version: "1.0", updateComponents: { surfaceId: "missing", components: [{ id: "root", component: "Text" }] } }];

/**
 * Drives a real MessageProcessor through the same admit → call → settle sequence `bridgeMcpApp` uses,
 * against a server whose every `a2ui_error` response is itself invalid (the spec's loop scenario).
 */
const run = (guarded: boolean) => {
  const guard = createErrorLoopGuard();
  const calls: string[] = [];
  const pending: (() => void)[] = [];
  const processor = new MessageProcessor([new Catalog("test:catalog", "1.0", [], [])] as never, undefined, {
    unifiedOutbound: true,
    outboundListener: (message: Record<string, unknown>) => {
      const call = toolCallFor(message, "reserved");
      if (!call || calls.length > 20) return;
      if (guarded && !guard.admit(message)) return;
      calls.push(call.name);
      pending.push(() => {
        const apply = () => processor.processMessagesWithErrors(invalidResponse as never);
        return guarded ? guard.settle(message, apply) : apply();
      });
    },
  } as never);
  processor.processMessagesWithErrors(invalidResponse as never);
  while (pending.length > 0) pending.shift()!();
  return calls;
};

test("MCP: without the guard an invalid a2ui_error response loops (the probe this guards against)", () => {
  assert.ok(run(false).length > 20);
});

test("MCP: an error raised while applying an a2ui_error response is never sent (spec: Loop prevention)", () => {
  assert.deepEqual(run(true), ["a2ui_error"]);
});

test("MCP: errors are coalesced while an a2ui_error call is in flight; non-errors always pass", () => {
  const guard = createErrorLoopGuard();
  const error = { version: "1.0", error: { code: "X", message: "m" } };
  const action = { version: "1.0", action: { name: "go", surfaceId: "s", sourceComponentId: "b", timestamp: "t", context: {} } };
  assert.equal(guard.admit(error), true);
  assert.equal(guard.admit(error), false);
  assert.equal(guard.admit(action), true);
  guard.settle(error, () => undefined);
  assert.equal(guard.admit(error), true);
});
