/**
 * `@m3e/a2ui/mcp-apps/server`: a tiny server-side helper for registering the prebuilt A2UI MCP App.
 *
 * Requires `@modelcontextprotocol/ext-apps` (and its `@modelcontextprotocol/server` peer) in the
 * server project; those are optional peers of this package. Runtime-agnostic (no Node imports): on
 * Node, `@m3e/a2ui/mcp-apps/node` reads the prebuilt page for you.
 */
import { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool } from "@modelcontextprotocol/ext-apps/server";

import { mcpEmbeddedResource, type A2uiWireMessage } from "../transport/wire.js";

/** A tool result that carries `messages` for the app to render, plus a plain-text fallback for hosts without MCP Apps. */
export const a2uiToolResult = (uri: string, messages: readonly A2uiWireMessage[], text: string) => ({
  content: [{ type: "text" as const, text }, mcpEmbeddedResource(uri, messages)],
});

type Server = Parameters<typeof registerAppResource>[0] & Parameters<typeof registerAppTool>[0];

export interface RegisterA2uiAppOptions {
  /** The `ui://` URI the renderer page is served from, e.g. `"ui://my-server/a2ui"`. */
  readonly resourceUri: `ui://${string}`;
  /** Resource display name. */
  readonly name?: string;
  /** The page HTML (`@m3e/a2ui/mcp-app.html`), or a function that loads it on each `resources/read`. */
  readonly html: string | (() => Promise<string>);
}

/**
 * Registers the A2UI renderer page as an MCP Apps `ui://` resource (`text/html;profile=mcp-app`).
 * Link a tool to it with `registerAppTool(server, name, { _meta: { ui: { resourceUri } } }, handler)`
 * and have that tool return `a2uiToolResult(...)`.
 */
export const registerA2uiAppResource = (server: Server, options: RegisterA2uiAppOptions) =>
  registerAppResource(
    server,
    options.name ?? "A2UI renderer",
    options.resourceUri,
    { description: "Self-contained A2UI renderer drawn with M3E.", mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const text = typeof options.html === "string" ? options.html : await options.html();
      return { contents: [{ uri: options.resourceUri, mimeType: RESOURCE_MIME_TYPE, text }] };
    },
  );

export { RESOURCE_MIME_TYPE, registerAppResource, registerAppTool };
