/**
 * `@m3e/a2ui/mcp-apps`: the browser-side glue that runs *inside* an MCP Apps iframe.
 *
 * It takes A2UI messages from the host's `ui/notifications/tool-result` and `tool-input`
 * notifications, feeds them to a `MessageProcessor`, and turns the processor's outbound messages
 * into `tools/call` requests on the originating MCP server, following the official guide
 * "A2UI in MCP Apps" (a2ui-project/a2ui @ c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d,
 * docs/site/src/content/docs/guides/a2ui-in-mcp-apps.mdx, "Step 2") and the A2UI MCP extension spec
 * ("Renderer-to-Server Interaction").
 *
 * It depends on the MCP Apps `App` only structurally, so this entry pulls in no third-party code:
 * pass the `App` from `@modelcontextprotocol/ext-apps` (the prebuilt `dist/mcp-app.html` already does).
 */
import { MessageProcessor, type Catalog } from "@a2ui/web_core";

import { m3eBasicCatalog } from "../index.js";
import {
  A2UI_MCP_META_KEY,
  messagesFromMcpToolResult,
  messagesFromValue,
  type A2uiWireMessage,
  type McpToolResultLike,
} from "../transport/wire.js";
import { mountSurfaces } from "../transport/mount.js";
import { toolCallFor, type McpActionMapping } from "./tools.js";

export { A2UI_MCP_META_KEY };
export { RESERVED_TOOLS, toolCallFor, type McpActionMapping, type McpToolCall } from "./tools.js";

/** The slice of `@modelcontextprotocol/ext-apps`' `App` this bridge needs. */
export interface McpAppLike {
  ontoolresult: ((params: never) => void) | undefined;
  ontoolinput: ((params: never) => void) | undefined;
  callServerTool(params: { name: string; arguments?: Record<string, unknown> }): Promise<McpToolResultLike>;
}

export interface McpAppBridgeOptions {
  /** Catalogs for the processor; default: the Basic-ID M3E catalog. */
  readonly catalogs?: readonly Catalog<never>[];
  /** Mounts every created surface as `<a2ui-surface>` under this element (omit to handle `processor.onSurfaceCreated` yourself). */
  readonly host?: Element;
  readonly actionMapping?: McpActionMapping;
  /**
   * Name of the tool-input argument that carries A2UI messages (default `"a2ui"`). A tool whose
   * `ui/notifications/tool-input` arguments include this key as a message list renders it, which
   * lets a model-visible entry tool supply the UI directly.
   */
  readonly toolInputKey?: string;
  /** Called with a note for each parse, processing or tool-call failure; nothing is ever thrown. */
  readonly onError?: (error: string) => void;
}

export interface McpAppBridge {
  readonly processor: MessageProcessor<never>;
  /** Feeds a tool result's A2UI messages to the processor (what `ontoolresult` and every action response do). */
  applyToolResult(result: McpToolResultLike): void;
  dispose(): void;
}

const noop = () => undefined;

/**
 * Wires an MCP Apps `app` to a fresh `MessageProcessor`. Call it before `app.connect()` so the
 * first `tool-result` is not missed.
 */
export const bridgeMcpApp = (app: McpAppLike, options: McpAppBridgeOptions = {}): McpAppBridge => {
  const report = options.onError ?? noop;
  const catalogs = options.catalogs ?? [m3eBasicCatalog as unknown as Catalog<never>];
  const inputKey = options.toolInputKey ?? "a2ui";

  const feed = (messages: readonly A2uiWireMessage[]) => {
    if (messages.length === 0) return;
    processor.processMessagesWithErrors(messages as never).forEach((e) => report(JSON.stringify(e)));
  };
  const applyToolResult = (result: McpToolResultLike) => {
    const { messages, errors } = messagesFromMcpToolResult(result);
    errors.forEach(report);
    feed(messages);
  };

  const processor = new MessageProcessor<never>(
    catalogs as unknown as Catalog<never>[],
    undefined,
    {
      unifiedOutbound: true,
      outboundListener: (message: unknown) => {
        const call = toolCallFor(message as Record<string, unknown>, options.actionMapping);
        if (!call) return report(`no MCP tool for outbound message: ${JSON.stringify(message)}`);
        app.callServerTool({ name: call.name, arguments: { ...call.arguments } }).then(applyToolResult, (error: unknown) =>
          report(`tools/call ${call.name} failed: ${String(error)}`),
        );
      },
    } as never,
  );

  const unmount = options.host ? mountSurfaces(processor, options.host) : noop;
  app.ontoolresult = ((params: McpToolResultLike) => applyToolResult(params)) as (params: never) => void;
  app.ontoolinput = ((params: { arguments?: Record<string, unknown> }) => {
    const carried = params.arguments?.[inputKey];
    if (carried === undefined) return;
    const { messages, errors } = messagesFromValue(carried, `tool input "${inputKey}"`);
    errors.forEach(report);
    feed(messages);
  }) as (params: never) => void;

  return {
    processor,
    applyToolResult,
    dispose: () => {
      app.ontoolresult = undefined;
      app.ontoolinput = undefined;
      unmount();
      processor.dispose();
    },
  };
};
