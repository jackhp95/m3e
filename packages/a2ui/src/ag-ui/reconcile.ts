import type { A2uiWireMessage } from "../transport/wire.js";

/**
 * How A2UI rides on AG-UI.
 *
 * AG-UI is not a UI spec; the A2UI spec only names it "the standard transport binding"
 * (specification/v1_0/docs/a2ui_protocol.md, "AG-UI binding"), so the concrete wire shape is the one
 * the AG-UI project ships in `@ag-ui/a2ui-middleware` (ag-ui-protocol/ag-ui @ e1a053f36e674ffcb3c3157c2611dbad600263c0,
 * `middlewares/a2ui-middleware/src/index.ts` and `types.ts`):
 *
 * - Agent to renderer: an AG-UI `ACTIVITY_SNAPSHOT` (or `ACTIVITY_DELTA`) event whose
 *   `activityType` is `"a2ui-surface"` and whose `content.a2ui_operations` is the list of A2UI
 *   messages for the activity, sent with `replace: true`, so each snapshot is the *whole* list so far.
 *   Snapshots without `a2ui_operations` are generation lifecycle states (`status: "building" |
 *   "retrying" | "failed"`) and carry nothing to render.
 * - Renderer to agent: the next run's `RunAgentInput.forwardedProps.a2uiAction.userAction` carries
 *   the action (`name`, `surfaceId`, `sourceComponentId`, `context`, `timestamp`).
 */
export const A2UI_ACTIVITY_TYPE = "a2ui-surface";
export const A2UI_OPERATIONS_KEY = "a2ui_operations";

/** The slice of an AG-UI message this package reads: an `activity` message the client assembled from snapshot/delta events. */
export interface AgUiMessageLike {
  readonly id: string;
  readonly role: string;
  readonly activityType?: string;
  readonly content?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The A2UI operations an activity message currently shows, or `undefined` for non-A2UI activities and lifecycle states. */
export const operationsOf = (message: AgUiMessageLike): readonly A2uiWireMessage[] | undefined => {
  if (message.role !== "activity" || message.activityType !== A2UI_ACTIVITY_TYPE || !isRecord(message.content)) return undefined;
  const ops = message.content[A2UI_OPERATIONS_KEY];
  return Array.isArray(ops) ? ops.filter(isRecord) : undefined;
};

const same = (a: A2uiWireMessage, b: A2uiWireMessage): boolean => JSON.stringify(a) === JSON.stringify(b);

/** True when `longer` starts with every operation of `shorter`, in order. */
const extendsPrefix = (longer: readonly A2uiWireMessage[], shorter: readonly A2uiWireMessage[]): boolean =>
  shorter.length <= longer.length && shorter.every((op, i) => same(op, longer[i]));

/** What the renderer must do to turn one activity's previously painted operations into `next`. */
export interface ActivityPlan {
  /** Surfaces to delete first (only when `next` rewrites history rather than extending it). */
  readonly deleteSurfaces: readonly { readonly surfaceId: string; readonly version: unknown }[];
  /** Operations to feed the processor, in order. */
  readonly apply: readonly A2uiWireMessage[];
}

/**
 * Plans the delta between the operations painted for an activity and the operations it now carries.
 *
 * `replace: true` snapshots resend the whole list, so the common case is that the new list *extends*
 * the old one and only the tail is applied. If it does not (a retry rewrote the surface), the surfaces
 * the old list created are deleted and the whole new list is applied, so replaying it is equivalent to
 * a fresh renderer seeing only the new activity.
 */
export const planActivity = (painted: readonly A2uiWireMessage[], next: readonly A2uiWireMessage[]): ActivityPlan => {
  if (extendsPrefix(next, painted)) return { deleteSurfaces: [], apply: next.slice(painted.length) };
  const created = painted.flatMap((op) => {
    const body = op.createSurface;
    return isRecord(body) && typeof body.surfaceId === "string" ? [{ surfaceId: body.surfaceId, version: op.version }] : [];
  });
  const deleteSurfaces = created.filter((c, i) => created.findIndex((o) => o.surfaceId === c.surfaceId) === i);
  return { deleteSurfaces, apply: next };
};
