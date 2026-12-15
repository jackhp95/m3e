/**
 * Browser harness the Playwright specs drive. It wires the real stack — `MessageProcessor`,
 * `<a2ui-surface>`, the M3E Basic catalog, `<m3e-theme>` — and exposes a small imperative surface on
 * `window.a2uiHarness` so specs can feed messages and read the outbound traffic and data model.
 */
import "@a2ui/lit";
import "@m3e/web/theme";
import { MessageProcessor, type ProcessableMessage, type SurfaceModel } from "@a2ui/web_core";

import { m3eBasicCatalog, m3eCatalog } from "../../src/index";
// Also exposes `window.conformance`, the in-page half of the adapter conformance run.
import "../conformance/page";

type Message = ProcessableMessage;

export interface Session {
  readonly processor: MessageProcessor<never>;
  readonly outbound: Record<string, unknown>[];
  readonly host: HTMLElement;
  readonly surfaces: Map<string, HTMLElement>;
}

const sessions: Session[] = [];

const start = (): Session => {
  document.body.replaceChildren();
  const theme = document.createElement("m3e-theme");
  theme.setAttribute("color", "#6750a4");
  const host = document.createElement("div");
  host.id = "host";
  theme.append(host);
  document.body.append(theme);

  const outbound: Record<string, unknown>[] = [];
  const processor = new MessageProcessor<never>([m3eBasicCatalog as never, m3eCatalog as never], undefined, {
    outboundListener: (message: unknown) => {
      outbound.push(structuredClone(message) as Record<string, unknown>);
    },
    unifiedOutbound: true,
  } as never);
  const surfaces = new Map<string, HTMLElement>();
  processor.onSurfaceCreated((surface: SurfaceModel<never>) => {
    const el = document.createElement("a2ui-surface") as HTMLElement & { surface: unknown };
    el.dataset.surfaceId = surface.id;
    el.surface = surface;
    host.append(el);
    surfaces.set(surface.id, el);
  });
  processor.model.onSurfaceDeleted.subscribe((id: string) => {
    surfaces.get(id)?.remove();
    surfaces.delete(id);
  });
  const session = { processor, outbound, host, surfaces };
  sessions.push(session);
  return session;
};

let current: Session | undefined;

const harness = {
  /** Starts a fresh session (and page content). */
  start(): void {
    current = start();
  },
  /** Sets the `<m3e-theme>` colour scheme and density (0, -1, -2) the surfaces render under. */
  theme(options: { scheme?: "light" | "dark" | "auto"; density?: number }): void {
    const theme = current!.host.parentElement as HTMLElement & { scheme: string; density: number };
    if (options.scheme !== undefined) theme.scheme = options.scheme;
    if (options.density !== undefined) theme.density = options.density;
  },
  process(messages: unknown[]): void {
    current!.processor.processMessages(messages as Message[]);
  },
  outbound(): Record<string, unknown>[] {
    return current!.outbound;
  },
  clearOutbound(): void {
    current!.outbound.length = 0;
  },
  dataModel(surfaceId: string): unknown {
    return (current!.processor.model.getSurface(surfaceId) as SurfaceModel<never> | undefined)?.dataModel.get("/");
  },
  /** Names of every custom element rendered under the surfaces. */
  renderedTags(): string[] {
    return [...new Set(Array.from(current!.host.querySelectorAll("*")).map((el) => el.tagName.toLowerCase()))].sort();
  },
};

declare global {
  interface Window {
    a2uiHarness: typeof harness;
    a2uiReady: true;
  }
}

window.a2uiHarness = harness;
window.a2uiReady = true;
