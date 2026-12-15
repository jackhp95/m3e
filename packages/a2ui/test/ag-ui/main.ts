/**
 * Browser page for the AG-UI e2e. A real `@ag-ui/client` agent whose `run()` replays recorded event
 * streams into the real AG-UI client pipeline, connected to the M3E catalog by `connectAgUi`.
 * `window.agUiHarness` lets the spec start a session, drive the first run and read what each run was
 * sent (`RunAgentInput`), i.e. exactly what an AG-UI server would receive.
 */
import "@a2ui/lit";
import "@m3e/web/theme";
import { AbstractAgent } from "@ag-ui/client";
import type { BaseEvent, RunAgentInput } from "@ag-ui/core";
import { from, type Observable } from "rxjs";

import { connectAgUi, type AgUiConnection } from "../../src/ag-ui/index";
import { mountSurfaces } from "../../src/transport/index";

type RunEvent = BaseEvent & { threadId?: string; runId?: string };

/** The ids of a recorded run are replaced by the live run's, as a server would stamp them. */
const stamp = (events: readonly RunEvent[], input: RunAgentInput): Observable<BaseEvent> =>
  from(events.map((e) => (e.type === "RUN_STARTED" || e.type === "RUN_FINISHED" ? { ...e, threadId: input.threadId, runId: input.runId } : e)));

class ReplayAgent extends AbstractAgent {
  readonly inputs: RunAgentInput[] = [];
  constructor(private readonly script: readonly (readonly RunEvent[])[]) {
    super();
  }
  run(input: RunAgentInput): Observable<BaseEvent> {
    this.inputs.push(structuredClone(input));
    return stamp(this.script[this.inputs.length - 1] ?? [], input);
  }
}

let connection: AgUiConnection | undefined;
let agent: ReplayAgent | undefined;
let unmount: (() => void) | undefined;

const harness = {
  /** `script[n]` is the event stream the n-th run of the agent replays. */
  start(script: RunEvent[][]): void {
    unmount?.();
    connection?.disconnect();
    document.body.replaceChildren();
    const theme = document.createElement("m3e-theme");
    const host = document.createElement("div");
    host.id = "host";
    theme.append(host);
    document.body.append(theme);

    agent = new ReplayAgent(script);
    connection = connectAgUi(agent, { onError: (error) => console.error(`[ag-ui] ${error}`) });
    unmount = mountSurfaces(connection.processor, host);
  },
  /** The first turn: runs the agent with the renderer capabilities in `forwardedProps`. */
  run: async (): Promise<void> => void (await connection!.run()),
  /** `forwardedProps` of every run the agent has been given, oldest first. */
  forwardedProps: (): unknown[] => agent!.inputs.map((i) => i.forwardedProps),
  surfaceIds: (): string[] => [...connection!.processor.getSurfaces().keys()],
};

declare global {
  interface Window {
    agUiHarness: typeof harness;
    agUiReady: true;
  }
}

window.agUiHarness = harness;
window.agUiReady = true;
