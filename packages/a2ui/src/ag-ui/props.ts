import type { RendererCapabilities } from "../transport/capabilities.js";

/** `forwardedProps` key the middleware reads a user action from. */
export const A2UI_ACTION_PROP = "a2uiAction";
/** `forwardedProps` key for renderer-to-agent messages other than `action` (this package's choice: the AG-UI binding does not define one). */
export const A2UI_MESSAGE_PROP = "a2uiMessage";

/** The `forwardedProps` for the run that reports `message` to the agent. */
export const forwardedPropsFor = (
  message: Readonly<Record<string, unknown>>,
  capabilities: RendererCapabilities | undefined,
): Record<string, unknown> => {
  const base = capabilities ? { a2uiRendererCapabilities: capabilities } : {};
  const action = message.action;
  return typeof action === "object" && action !== null
    ? { ...base, [A2UI_ACTION_PROP]: { userAction: action } }
    : { ...base, [A2UI_MESSAGE_PROP]: message };
};
