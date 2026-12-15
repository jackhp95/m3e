// Builds the recorded AG-UI event stream the e2e replays, from an official A2UI example's messages.
//
// The event shapes are the ones `@ag-ui/a2ui-middleware` emits (ag-ui-protocol/ag-ui @
// e1a053f36e674ffcb3c3157c2611dbad600263c0, middlewares/a2ui-middleware/src/index.ts, vendored under
// test/fixtures/transport-specs/): one `a2ui-surface` activity on a stable messageId, first a
// `status: "building"` lifecycle snapshot, then `replace: true` snapshots whose `a2ui_operations`
// grow as the agent streams, so the last one holds the whole surface.

const THREAD_ID = "thread-a2ui-fixture";
const RUN_ID = "run-a2ui-fixture";
const MESSAGE_ID = "a2ui-surface-call_fixture_1";

const snapshot = (content) => ({ type: "ACTIVITY_SNAPSHOT", messageId: MESSAGE_ID, activityType: "a2ui-surface", content, replace: true });

/** @param {readonly object[]} messages the A2UI messages of one official example */
export const agUiEventsFor = (messages) => [
  { type: "RUN_STARTED", threadId: THREAD_ID, runId: RUN_ID },
  snapshot({ status: "building" }),
  ...messages.map((_, i) => snapshot({ a2ui_operations: messages.slice(0, i + 1) })),
  { type: "RUN_FINISHED", threadId: THREAD_ID, runId: RUN_ID },
];
