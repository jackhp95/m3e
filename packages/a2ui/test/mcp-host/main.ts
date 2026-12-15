/**
 * Browser page for the MCP Apps e2e: this page is the MCP Apps HOST. It is built from the reference
 * host half of `@modelcontextprotocol/ext-apps` (`AppBridge` + `PostMessageTransport`, from
 * `@modelcontextprotocol/ext-apps/app-bridge`) and an in-memory MCP server/client pair, and loads the
 * real `dist/mcp-app.html` into a sandboxed iframe, the way a host does after `resources/read`.
 */
import { AppBridge, PostMessageTransport } from "@modelcontextprotocol/ext-apps/app-bridge";
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { McpServer } from "@modelcontextprotocol/server";
// The MCP SDK needs zod 4 (hoisted to the repo root); this package's own `zod` is v3 (web_core's), so import the root one explicitly.
import { z } from "../../../../node_modules/zod";

import { a2uiToolResult, registerA2uiAppResource } from "../../src/mcp-apps/server";

const APP_URI = "ui://a2ui-test/app";
const DATA_URI = "a2ui://counter-card/data";

interface Payloads {
  /** The messages the entry tool returns (create + components + initial data model). */
  readonly initial: Record<string, unknown>[];
  /** Builds the messages the callback tool returns for a new count. */
  readonly update: (count: number) => Record<string, unknown>[];
}

const toolCalls: Record<string, unknown>[] = [];
const requestedUris: string[] = [];
let session: { client: Client; bridge: AppBridge } | undefined;

const start = async (payloads: Payloads): Promise<void> => {
  toolCalls.length = 0;
  requestedUris.length = 0;
  let count = 0;

  // ---- the MCP server (in memory): the exact registration a real server does ----
  const server = new McpServer({ name: "a2ui-test-server", version: "1.0.0" });
  registerA2uiAppResource(server, {
    resourceUri: APP_URI,
    html: async () => {
      // Test-only: the "server" reads the built page the way a Node server reads dist/mcp-app.html.
      requestedUris.push(APP_URI);
      return (await fetch("/mcp-app.html")).text();
    },
  });
  registerAppTool(
    server,
    "open_counter_app",
    { title: "Open counter", description: "Opens the counter.", inputSchema: {}, _meta: { ui: { resourceUri: APP_URI, visibility: ["model"] } } },
    async () => a2uiToolResult(DATA_URI, payloads.initial, `Counter opened at ${count}.`),
  );
  server.registerTool(
    "increase_counter",
    {
      title: "Increase counter",
      description: "Increments the counter.",
      inputSchema: z.object({ step: z.number() }),
      _meta: { ui: { visibility: ["app"] } },
    },
    async (args) => {
      toolCalls.push(structuredClone(args as Record<string, unknown>));
      count += (args as { step: number }).step;
      return a2uiToolResult(DATA_URI, payloads.update(count), `Count is now ${count}.`);
    },
  );

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: "a2ui-test-host", version: "1.0.0" });
  await client.connect(clientTransport);

  // ---- the host: fetch the UI resource, run the entry tool, mount the sandboxed iframe ----
  const html = await client.readResource({ uri: APP_URI });
  const content = html.contents[0];
  if (!("text" in content)) throw new Error("ui:// resource has no text");
  const toolResult = await client.callTool({ name: "open_counter_app", arguments: {} });

  const iframe = document.createElement("iframe");
  iframe.title = "mcp-app";
  iframe.setAttribute("sandbox", "allow-scripts"); // no allow-same-origin: an opaque origin, as real hosts do
  iframe.style.cssText = "width: 480px; height: 320px; border: 1px solid #888";
  // The strictest CSP an MCP Apps host may impose on an app that declares no external domains:
  // nothing loads from the network, so the page must be fully self-contained.
  const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'";
  if (!/<head>/i.test(content.text)) throw new Error("mcp-app.html has no <head> to carry the CSP");
  iframe.srcdoc = content.text.replace(/<head>/i, `<head><meta http-equiv="Content-Security-Policy" content="${csp}">`);
  document.body.replaceChildren(iframe);

  const bridge = new AppBridge(client, { name: "a2ui-test-host", version: "1.0.0" }, { serverTools: {}, openLinks: {} });
  bridge.oninitialized = () => {
    void bridge.sendToolInput({ arguments: {} }).then(() => bridge.sendToolResult(toolResult as never));
  };
  session = { client, bridge };
  await bridge.connect(new PostMessageTransport(iframe.contentWindow!, iframe.contentWindow!));
};

const harness = {
  start,
  /** Arguments the server's `increase_counter` handler received, in order. */
  toolCalls: (): Record<string, unknown>[] => toolCalls,
  /** `resources/read` of the ui:// page happened once per session. */
  resourceReads: (): string[] => requestedUris,
  stop: async (): Promise<void> => {
    await session?.bridge.close();
    await session?.client.close();
  },
};

declare global {
  interface Window {
    mcpHostHarness: typeof harness;
    mcpHostReady: true;
  }
}

window.mcpHostHarness = harness;
window.mcpHostReady = true;
