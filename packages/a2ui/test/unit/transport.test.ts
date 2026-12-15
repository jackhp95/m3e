import assert from "node:assert/strict";
import { test } from "node:test";

import { rendererCapabilities, rendererCapabilitiesMetadata } from "../../src/transport/capabilities.js";
import {
  A2UI_MIME_TYPE,
  a2aDataPart,
  isA2uiMimeType,
  mcpEmbeddedResource,
  messagesFromA2aParts,
  messagesFromJsonText,
  messagesFromMcpResourceContents,
  messagesFromMcpToolResult,
  type A2uiWireMessage,
} from "../../src/transport/wire.js";
import { A2A_SPEC, MCP_APPS_GUIDE, MCP_SPEC, has, theBlock } from "./spec-blocks.js";

// ---- A2A (specification/v1_0/extensions/a2a, commit c6a297a) ----

test("A2A: the spec's agent-to-renderer DataPart yields its message list", () => {
  const part = theBlock<{ data: A2uiWireMessage[] }>(A2A_SPEC, (b) => has(b, "data") && has(b, "metadata", "mimeType") && Array.isArray((b as { data: unknown }).data) && JSON.stringify(b).includes("createSurface"));
  const { messages, errors } = messagesFromA2aParts([{ text: "ignored" } as never, part as never]);
  assert.deepEqual(errors, []);
  assert.deepEqual(messages, part.data);
  assert.equal(messages.length, 2);
});

test("A2A: the spec's renderer-to-agent action DataPart is read the same way", () => {
  const part = theBlock<{ data: A2uiWireMessage[] }>(A2A_SPEC, (b) => JSON.stringify(b).includes('"action"') && has(b, "metadata", "mimeType"));
  assert.deepEqual(messagesFromA2aParts([part as never]).messages, part.data);
});

test("A2A: parts without the A2UI mimeType, non-data parts and a bad part are skipped or reported without stopping the rest", () => {
  const good = a2aDataPart([{ version: "1.0", deleteSurface: { surfaceId: "s" } }]);
  const result = messagesFromA2aParts([
    { kind: "text" },
    { kind: "data", data: [{ x: 1 }], metadata: { mimeType: "application/json" } },
    { kind: "data", data: "nope", metadata: { mimeType: A2UI_MIME_TYPE } },
    good,
  ] as never);
  assert.deepEqual(result.messages, good.data);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /a2a part 2/);
});

test("A2A: a2aDataPart produces exactly the shape the spec's example DataPart has", () => {
  const spec = theBlock<{ data: A2uiWireMessage[]; kind: string; metadata: unknown }>(A2A_SPEC, (b) => has(b, "metadata", "mimeType") && JSON.stringify(b).includes("createSurface"));
  assert.deepEqual(a2aDataPart(spec.data), spec);
});

test("A2A: a2uiRendererCapabilities equals the spec's SendMessageRequest example", () => {
  const example = theBlock<{ message: { metadata: { a2uiRendererCapabilities: Record<string, { supportedCatalogIds: string[] }> } } }>(A2A_SPEC, (b) => has(b, "message", "metadata", "a2uiRendererCapabilities"));
  const expected = example.message.metadata.a2uiRendererCapabilities;
  const ids = expected["1.0"].supportedCatalogIds;
  assert.deepEqual(rendererCapabilities(ids), expected);
  assert.deepEqual(rendererCapabilitiesMetadata(ids.map((catalogId) => ({ catalogId }))), { a2uiRendererCapabilities: expected });
});

test("capabilities: ids are de-duplicated, id-less catalogs dropped, inline catalogs opt-in", () => {
  const caps = rendererCapabilities([{ id: "a" }, { catalogId: "b" }, "a", {}], { inlineCatalogs: [{ catalogId: "c" }] });
  assert.deepEqual(caps, { "1.0": { supportedCatalogIds: ["a", "b"], inlineCatalogs: [{ catalogId: "c" }] } });
});

// ---- MCP (specification/v1_0/extensions/mcp, commit c6a297a) ----

test("MCP: the spec's resources/read response yields the template's messages", () => {
  const response = theBlock<{ result: { contents: { text: string }[] } }>(MCP_SPEC, (b) => has(b, "result", "contents") && JSON.stringify(b).includes("recipe-card"));
  const { messages, errors } = messagesFromMcpResourceContents(response.result.contents);
  assert.deepEqual(errors, []);
  assert.deepEqual(messages, JSON.parse(response.result.contents[0].text));
  assert.equal(messages.length, 2);
});

test("MCP: a base64 blob is decoded as UTF-8", () => {
  const text = JSON.stringify([{ version: "1.0", deleteSurface: { surfaceId: "é" } }]);
  const blob = Buffer.from(text, "utf8").toString("base64");
  assert.deepEqual(messagesFromMcpResourceContents([{ uri: "a2ui://x", mimeType: A2UI_MIME_TYPE, blob }]).messages, JSON.parse(text));
});

test("MCP: the spec's tools/call response carries its updateDataModel in an EmbeddedResource", () => {
  const response = theBlock<{ result: { content: unknown[] } }>(MCP_SPEC, (b) => has(b, "result", "content") && JSON.stringify(b).includes("application/a2ui+json"));
  const { messages, errors } = messagesFromMcpToolResult(response.result as never);
  assert.deepEqual(errors, []);
  assert.equal(messages.length, 1);
  assert.ok("updateDataModel" in messages[0]);
});

test("MCP: _meta[org.a2ui/ui].messages is processed before embedded resources; isError results are never applied", () => {
  const first: A2uiWireMessage = { version: "1.0", deleteSurface: { surfaceId: "a" } };
  const second: A2uiWireMessage = { version: "1.0", deleteSurface: { surfaceId: "b" } };
  const result = { content: [mcpEmbeddedResource("a2ui://x", [second])], _meta: { "org.a2ui/ui": { messages: [first] } } };
  assert.deepEqual(messagesFromMcpToolResult(result).messages, [first, second]);
  const failed = messagesFromMcpToolResult({ ...result, isError: true });
  assert.deepEqual(failed.messages, []);
  assert.equal(failed.errors.length, 1);
});

test("MCP: the official MCP Apps guide's counter payloads parse as message lists", () => {
  const initial = theBlock<A2uiWireMessage[]>(MCP_APPS_GUIDE, (b) => Array.isArray(b) && JSON.stringify(b).includes('"counter_card"') && JSON.stringify(b).includes('"createSurface"') && JSON.stringify(b).includes('"1.0"'));
  const update = theBlock<A2uiWireMessage[]>(MCP_APPS_GUIDE, (b) => Array.isArray(b) && b.length === 1 && JSON.stringify(b).includes('"/count"') && JSON.stringify(b).includes('"1.0"'));
  assert.deepEqual(messagesFromJsonText(JSON.stringify(initial)).messages, initial);
  assert.deepEqual(messagesFromMcpToolResult({ content: [mcpEmbeddedResource("a2ui://counter-card/data", update)] }).messages, update);
});

test("MCP: malformed JSON is reported, not thrown", () => {
  const result = messagesFromMcpResourceContents([{ uri: "a2ui://bad", mimeType: A2UI_MIME_TYPE, text: "{nope" }]);
  assert.deepEqual(result.messages, []);
  assert.match(result.errors[0], /invalid JSON/);
});

test("mime type matching ignores case and parameters and accepts the legacy spelling", () => {
  assert.equal(isA2uiMimeType("Application/A2UI+JSON; charset=utf-8"), true);
  assert.equal(isA2uiMimeType("application/json+a2ui"), true);
  assert.equal(isA2uiMimeType("application/json"), false);
  assert.equal(isA2uiMimeType(undefined), false);
});
