/**
 * Loop prevention for the reserved `a2ui_error` tool.
 *
 * The A2UI MCP extension spec (a2ui-project/a2ui @ c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d,
 * specification/v1_0/extensions/mcp/docs/a2ui_extension_specification.md, `a2ui_error`, "Loop
 * prevention"): clients MUST NOT send `a2ui_error` calls for errors raised while hydrating or
 * evaluating the response of an `a2ui_error` call itself, and SHOULD coalesce or rate-limit.
 *
 * The guard does both: an `error` raised while an `a2ui_error` response is being applied is never
 * admitted, and while one `a2ui_error` call is in flight further errors are dropped (coalesced).
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether an outbound renderer message is an `error` report. */
export const isErrorMessage = (message: Readonly<Record<string, unknown>>): boolean => isRecord(message.error);

export interface ErrorLoopGuard {
  /** Whether `message` may go out now; admitting an `error` marks an `a2ui_error` call as in flight. */
  admit(message: Readonly<Record<string, unknown>>): boolean;
  /**
   * Applies the response of the call made for `message` (pass a no-op when the call failed).
   * Errors raised while applying an `a2ui_error` response are not admitted.
   */
  settle(message: Readonly<Record<string, unknown>>, apply: () => void): void;
}

export const createErrorLoopGuard = (): ErrorLoopGuard => {
  let inFlight = false;
  let applyingErrorResponse = false;
  return {
    admit: (message) => {
      if (!isErrorMessage(message)) return true;
      if (inFlight || applyingErrorResponse) return false;
      inFlight = true;
      return true;
    },
    settle: (message, apply) => {
      if (!isErrorMessage(message)) return apply();
      inFlight = false;
      applyingErrorResponse = true;
      try {
        apply();
      } finally {
        applyingErrorResponse = false;
      }
    },
  };
};
