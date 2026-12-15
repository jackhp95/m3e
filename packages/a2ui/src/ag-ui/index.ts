/**
 * `@m3e/a2ui/ag-ui`: connects an AG-UI agent to an A2UI `MessageProcessor`.
 *
 * Inbound, it feeds the A2UI messages carried by `a2ui-surface` activities into
 * `processor.processMessages()`; outbound, it sends the processor's `action`, `callAgentFunction` and
 * `rendererFunctionResponse` messages back as the next AG-UI run. Renderer `error` messages do not
 * start a run (the AG-UI A2UI middleware reads only `a2uiAction.userAction`, so a run would carry
 * nothing the agent can use, and an agent reply that fails validation would loop): they go to
 * `onRendererError`. It never interprets A2UI itself (that is `@a2ui/web_core`). See
 * `./reconcile.ts` for the wire shape and its source.
 *
 * It depends on AG-UI only structurally (any object shaped like `@ag-ui/client`'s `AbstractAgent`
 * works), so it imports no `@ag-ui/*` code and declares no dependency on it; you need
 * `@ag-ui/client` only to build the agent you pass in.
 */
import { MessageProcessor, type Catalog, type SurfaceModel } from "@a2ui/web_core";

import { m3eBasicCatalog } from "../index.js";
import { rendererCapabilitiesMetadata, type RendererCapabilities } from "../transport/capabilities.js";
import type { A2uiWireMessage } from "../transport/wire.js";
import { forwardedPropsFor } from "./props.js";
import { operationsOf, planActivity, type AgUiMessageLike } from "./reconcile.js";

export { A2UI_ACTIVITY_TYPE, A2UI_OPERATIONS_KEY, operationsOf, planActivity } from "./reconcile.js";
export type { ActivityPlan, AgUiMessageLike } from "./reconcile.js";
export { A2UI_ACTION_PROP, A2UI_MESSAGE_PROP, forwardedPropsFor } from "./props.js";

/** The slice of `@ag-ui/client`'s `AbstractAgent` this module needs. */
export interface AgUiAgentLike {
  readonly messages: readonly AgUiMessageLike[];
  subscribe(subscriber: { onMessagesChanged?: (params: { messages: readonly AgUiMessageLike[] }) => void }): { unsubscribe(): void };
  runAgent(parameters?: { forwardedProps?: Record<string, unknown> }): Promise<unknown>;
}

export interface AgUiConnectionOptions {
  /** Catalogs the surfaces may use; default: the Basic-ID M3E catalog. Their ids go out as `supportedCatalogIds`. */
  readonly catalogs?: readonly Catalog<never>[];
  /** Called for every surface the agent creates (mount it with `mountSurfaces` or your own `<a2ui-surface>`). */
  readonly onSurfaceCreated?: (surface: SurfaceModel<never>) => void;
  readonly onSurfaceDeleted?: (surfaceId: string) => void;
  /** Called with a note for each processing or send failure; nothing is ever thrown. */
  readonly onError?: (error: string) => void;
  /** Called with each outbound renderer `error` message (default: reported through `onError`). Forward it yourself if your agent wants it. */
  readonly onRendererError?: (message: Readonly<Record<string, unknown>>) => void;
}

export interface AgUiConnection {
  readonly processor: MessageProcessor<never>;
  /** `{ a2uiRendererCapabilities }`: pass as `forwardedProps` on your own `runAgent` calls so the agent knows the catalogs. */
  readonly capabilities: { readonly a2uiRendererCapabilities: RendererCapabilities };
  /** Runs the agent once with the capabilities in `forwardedProps` (a convenience for the first turn). */
  run(parameters?: { forwardedProps?: Record<string, unknown> }): Promise<unknown>;
  disconnect(): void;
}

const noop = () => undefined;

/**
 * Connects `agent` to a fresh `MessageProcessor` over `options.catalogs`.
 *
 * Every `a2ui-surface` activity the agent streams is replayed into the processor in order (idempotently:
 * a snapshot that extends what was already painted applies only its new tail; one that rewrites it
 * recreates the surfaces it had created). Every outbound renderer message becomes a `runAgent` call.
 */
export const connectAgUi = (agent: AgUiAgentLike, options: AgUiConnectionOptions = {}): AgUiConnection => {
  const catalogs = options.catalogs ?? [m3eBasicCatalog as unknown as Catalog<never>];
  const report = options.onError ?? noop;
  const metadata = rendererCapabilitiesMetadata(catalogs as never);

  const processor = new MessageProcessor<never>(
    catalogs as unknown as Catalog<never>[],
    undefined,
    {
      unifiedOutbound: true,
      outboundListener: (message: unknown) => {
        const outbound = message as Record<string, unknown>;
        if (typeof outbound.error === "object" && outbound.error !== null) {
          return options.onRendererError ? options.onRendererError(outbound) : report(`renderer error: ${JSON.stringify(outbound)}`);
        }
        const props = forwardedPropsFor(message as Record<string, unknown>, metadata.a2uiRendererCapabilities);
        agent.runAgent({ forwardedProps: props }).catch((error: unknown) => report(`runAgent failed: ${String(error)}`));
      },
    } as never,
  );
  if (options.onSurfaceCreated) processor.onSurfaceCreated(options.onSurfaceCreated);
  if (options.onSurfaceDeleted) processor.onSurfaceDeleted(options.onSurfaceDeleted);

  const painted = new Map<string, readonly A2uiWireMessage[]>();
  const feed = (messages: readonly A2uiWireMessage[]) => {
    if (messages.length === 0) return;
    processor.processMessagesWithErrors(messages as never).forEach((e) => report(JSON.stringify(e)));
  };
  const reconcile = (messages: readonly AgUiMessageLike[]) => {
    for (const message of messages) {
      const next = operationsOf(message);
      if (!next) continue;
      const plan = planActivity(painted.get(message.id) ?? [], next);
      painted.set(message.id, next);
      feed(plan.deleteSurfaces.map(({ surfaceId, version }) => ({ version, deleteSurface: { surfaceId } })));
      feed(plan.apply);
    }
  };

  reconcile(agent.messages);
  const subscription = agent.subscribe({ onMessagesChanged: ({ messages }) => reconcile(messages) });

  return {
    processor,
    capabilities: metadata,
    run: (parameters) => agent.runAgent({ ...parameters, forwardedProps: { ...metadata, ...parameters?.forwardedProps } }),
    disconnect: () => {
      subscription.unsubscribe();
      processor.dispose();
    },
  };
};
