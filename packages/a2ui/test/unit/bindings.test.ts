import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { A2UI_ACTIVITY_TYPE, A2UI_OPERATIONS_KEY, operationsOf, planActivity } from "../../src/ag-ui/reconcile.js";
import { A2UI_ACTION_PROP, A2UI_MESSAGE_PROP, forwardedPropsFor } from "../../src/ag-ui/props.js";
import { RESERVED_TOOLS, toolCallFor } from "../../src/mcp-apps/tools.js";
import { rendererCapabilities } from "../../src/transport/capabilities.js";
import { A2A_SPEC, AG_UI_MIDDLEWARE_INDEX, MCP_SPEC, has, theBlock } from "./spec-blocks.js";

const op = (surfaceId: string, kind = "updateComponents") => ({ version: "1.0", [kind]: { surfaceId } });

// ---- AG-UI: the constants must be the ones the AG-UI middleware source actually uses ----

test("AG-UI constants match the pinned @ag-ui/a2ui-middleware source", () => {
  const source = readFileSync(AG_UI_MIDDLEWARE_INDEX, "utf8");
  assert.ok(source.includes(`export const A2UIActivityType = "${A2UI_ACTIVITY_TYPE}"`));
  const types = readFileSync(AG_UI_MIDDLEWARE_INDEX.replace("index.ts", "types.ts"), "utf8");
  assert.ok(types.includes("a2uiAction?:") && types.includes("userAction: A2UIUserAction"));
  assert.ok(source.includes("A2UI_OPERATIONS_KEY"));
  assert.equal(A2UI_OPERATIONS_KEY, "a2ui_operations");
});

test("AG-UI: only a2ui-surface activities with an operations list render; lifecycle states do not", () => {
  const ops = [op("s")];
  assert.deepEqual(operationsOf({ id: "1", role: "activity", activityType: A2UI_ACTIVITY_TYPE, content: { [A2UI_OPERATIONS_KEY]: ops } }), ops);
  assert.equal(operationsOf({ id: "1", role: "activity", activityType: A2UI_ACTIVITY_TYPE, content: { status: "building" } }), undefined);
  assert.equal(operationsOf({ id: "1", role: "activity", activityType: "other", content: { [A2UI_OPERATIONS_KEY]: ops } }), undefined);
  assert.equal(operationsOf({ id: "1", role: "assistant", content: "hi" }), undefined);
});

test("AG-UI: a snapshot that extends the painted list applies only its tail", () => {
  const a = { version: "1.0", createSurface: { surfaceId: "s" } };
  const b = op("s");
  assert.deepEqual(planActivity([], [a]), { deleteSurfaces: [], apply: [a] });
  assert.deepEqual(planActivity([a], [a, b]), { deleteSurfaces: [], apply: [b] });
  assert.deepEqual(planActivity([a, b], [a, b]), { deleteSurfaces: [], apply: [] });
});

test("AG-UI: a snapshot that rewrites history recreates the surfaces it had created", () => {
  const old = { version: "1.0", createSurface: { surfaceId: "s" } };
  const rewritten = [{ version: "1.0", createSurface: { surfaceId: "s", catalogId: "other" } }, op("s")];
  assert.deepEqual(planActivity([old, op("s")], rewritten), { deleteSurfaces: [{ surfaceId: "s", version: "1.0" }], apply: rewritten });
});

test("AG-UI: an action goes out as forwardedProps.a2uiAction.userAction with the capabilities beside it", () => {
  const caps = rendererCapabilities(["https://example.test/catalog.json"]);
  const action = { name: "submit", surfaceId: "s", sourceComponentId: "b", timestamp: "2026-01-15T12:00:00Z", context: { x: 1 } };
  assert.deepEqual(forwardedPropsFor({ version: "1.0", action }, caps), { a2uiRendererCapabilities: caps, [A2UI_ACTION_PROP]: { userAction: action } });
  const call = { version: "1.0", callAgentFunction: { surfaceId: "s", functionCallId: "f1" } };
  assert.deepEqual(forwardedPropsFor(call, undefined), { [A2UI_MESSAGE_PROP]: call });
});

// ---- MCP Apps: tool mapping against the spec's own a2ui_action example ----

test("MCP Apps: default mapping calls the tool named by the action with its context (official guide)", () => {
  const action = { name: "increase_counter", surfaceId: "counter_card", sourceComponentId: "increment_button", timestamp: "2026-01-01T00:00:00Z", context: { step: 1 } };
  assert.deepEqual(toolCallFor({ version: "1.0", action }), { name: "increase_counter", arguments: { step: 1 } });
});

test("MCP Apps: reserved mapping reproduces the spec's a2ui_action tools/call params", () => {
  const spec = theBlock<{ name: string; arguments: Record<string, unknown> }>(MCP_SPEC, (b) => has(b, "name") && (b as { name: unknown }).name === "a2ui_action" && has(b, "arguments", "sourceComponentId"));
  const call = toolCallFor({ version: "1.0", action: spec.arguments }, "reserved");
  assert.deepEqual(call, { name: spec.name, arguments: spec.arguments });
  assert.equal(RESERVED_TOOLS.action, "a2ui_action");
});

test("MCP Apps: non-action messages always use their reserved tool; unknown messages have none", () => {
  const error = { code: "VALIDATION_FAILED", surfaceId: "s", path: "/x", message: "m" };
  assert.deepEqual(toolCallFor({ version: "1.0", error }), { name: "a2ui_error", arguments: error });
  const fn = { surfaceId: "s", functionCallId: "f", callFunction: { call: "x" } };
  assert.deepEqual(toolCallFor({ version: "1.0", callAgentFunction: fn }), { name: "a2ui_call_function", arguments: fn });
  assert.equal(toolCallFor({ version: "1.0" }), undefined);
});

test("transport spec blocks exist (guards the vendored fixtures)", () => {
  assert.ok(theBlock(A2A_SPEC, (b) => has(b, "message", "metadata", "a2uiRendererCapabilities")));
});
