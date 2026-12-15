/** Pure mapping from outbound A2UI renderer messages to MCP `tools/call` parameters. */

/** `tools/call` parameters. */
export interface McpToolCall {
  readonly name: string;
  readonly arguments: Readonly<Record<string, unknown>>;
}

/**
 * How outbound renderer messages map to MCP tools.
 *
 * - `"action-name"` (default, the official guide): an `action` calls the tool named by the action
 *   (`action.event.name`) with `action.context` as its arguments. Other message kinds use the
 *   reserved tools below.
 * - `"reserved"` (A2UI MCP extension spec): every outbound message calls its reserved app-only tool.
 */
export type McpActionMapping = "action-name" | "reserved";

/** Reserved app-only tool names of the A2UI MCP extension, by renderer-to-agent message key. */
export const RESERVED_TOOLS = {
  action: "a2ui_action",
  error: "a2ui_error",
  callAgentFunction: "a2ui_call_function",
  rendererFunctionResponse: "a2ui_function_response",
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The `tools/call` an outbound renderer message turns into, or `undefined` when it has no MCP counterpart. */
export const toolCallFor = (message: Readonly<Record<string, unknown>>, mapping: McpActionMapping = "action-name"): McpToolCall | undefined => {
  for (const [key, tool] of Object.entries(RESERVED_TOOLS)) {
    const body = message[key];
    if (!isRecord(body)) continue;
    if (key === "action" && mapping === "action-name") {
      return typeof body.name === "string" ? { name: body.name, arguments: isRecord(body.context) ? body.context : {} } : undefined;
    }
    return { name: tool, arguments: body };
  }
  return undefined;
};
