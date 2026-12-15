import { expect, type A2ui, type A2uiMessage } from "./fixtures";

export const BASIC = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";

export interface Spec {
  readonly id: string;
  readonly component: string;
  readonly [prop: string]: unknown;
}

/** A `createSurface` that carries its components and data model (the v1.0 single-message form). */
export const createSurface = (surfaceId: string, components: Spec[], dataModel: Record<string, unknown> = {}): A2uiMessage[] => [
  { version: "1.0", createSurface: { surfaceId, catalogId: BASIC, components, dataModel } },
];

/** A primary Button labelled `label` whose event carries `context` (bindings resolve at click time). */
export const submit = (context: Record<string, unknown>, id = "submit", name = "submit"): Spec[] => [
  { id, component: "Button", variant: "primary", child: `${id}_label`, action: { event: { name, context } } },
  { id: `${id}_label`, component: "Text", text: "Submit" },
];

/** Asserts the *exact* outbound action (timestamp aside), and that it is the only outbound message. */
export const expectAction = async (
  a2ui: A2ui,
  expected: { name: string; surfaceId: string; sourceComponentId: string; context: Record<string, unknown> },
): Promise<void> => {
  await expect.poll(() => a2ui.outbound()).toHaveLength(1);
  const [message] = await a2ui.outbound();
  expect(message).toEqual({
    version: "1.0",
    action: { ...expected, timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) },
  });
};
