/**
 * Gate A: every official Basic-catalog example (vendored at a pinned upstream commit, see
 * test/fixtures/official/NOTICE.md) renders in real Chromium with no console errors, no unresolved
 * component, only M3E-backed catalog elements, and the content each example describes (every literal and
 * `@path`-bound string, with tabs selected and modals opened; see `test/harness/expect-rendered.ts`).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expectRendered } from "../harness/expect-rendered";
import { expect, test, type A2uiMessage } from "./fixtures";
import { MAPPING, OFFICIAL } from "./paths";

const EXAMPLES = join(OFFICIAL, "catalogs", "basic", "v1", "examples");
const mapping = JSON.parse(readFileSync(MAPPING, "utf8")) as {
  components: Record<string, { element: string }>;
};
const ELEMENT_FOR = Object.fromEntries(Object.entries(mapping.components).map(([type, { element }]) => [type, element]));
const KNOWN_ELEMENTS = new Set(Object.values(ELEMENT_FOR));

interface Component {
  id: string;
  component: string;
  [prop: string]: unknown;
}

const files = readdirSync(EXAMPLES).filter((f) => f.endsWith(".json")).sort();

/** The component types visible on first paint: everything reachable from `root`, minus unopened tabs and modal content. */
const initiallyVisibleTypes = (messages: A2uiMessage[]): Set<string> => {
  const byId = new Map<string, Component>();
  for (const message of messages) {
    const create = message.createSurface as { components?: Component[] } | undefined;
    const update = message.updateComponents as { components?: Component[] } | undefined;
    for (const c of [...(create?.components ?? []), ...(update?.components ?? [])]) byId.set(c.id, c);
  }
  const refs = (c: Component): string[] => {
    const out: string[] = [];
    const push = (ref: unknown) => {
      if (typeof ref === "string") out.push(ref);
      else if (ref && typeof ref === "object" && "componentId" in ref) out.push(String((ref as { componentId: string }).componentId));
    };
    if (c.component === "Tabs") push((c.tabs as Array<{ child: unknown }> | undefined)?.[0]?.child);
    else if (c.component === "Modal") push(c.trigger);
    else {
      push(c.child);
      const children = c.children;
      if (Array.isArray(children)) children.forEach(push);
      else push(children);
    }
    return out;
  };
  const seen = new Set<string>();
  const visit = (id: string): void => {
    const c = byId.get(id);
    if (!c || seen.has(id)) return;
    seen.add(id);
    refs(c).forEach(visit);
  };
  visit("root");
  return new Set([...seen].map((id) => byId.get(id)!.component));
};

test.describe("official Basic catalog examples", () => {
  test("all 43 examples are present", () => {
    expect(files).toHaveLength(43);
  });

  for (const file of files) {
    test(file, async ({ a2ui }) => {
      const { messages } = JSON.parse(readFileSync(join(EXAMPLES, file), "utf8")) as { messages: A2uiMessage[] };
      await a2ui.process(messages);
      await a2ui.settled();

      const expected = [...initiallyVisibleTypes(messages)].map((type) => ELEMENT_FOR[type]);
      await expect.poll(() => a2ui.renderedTags(), { message: "catalog elements for every visible component" }).toEqual(
        expect.arrayContaining(expected),
      );

      const tags = await a2ui.renderedTags();
      const catalogTags = tags.filter((t) => t.startsWith("m3e-a2ui-"));
      expect(catalogTags.filter((t) => !KNOWN_ELEMENTS.has(t)), "unknown catalog elements").toEqual([]);
      expect(tags.filter((t) => t.startsWith("a2ui-") && t !== "a2ui-surface"), "stock a2ui-* elements").toEqual([]);
      await expectRendered(a2ui, messages);
      expect(await a2ui.page.locator("a2ui-surface").allTextContents()).not.toContain("Error rendering surface");
      expect(
        a2ui.warnings.filter((w) => /not found|missing tagName|unresolved|unknown component/i.test(w)),
        "unresolved-component warnings",
      ).toEqual([]);
    });
  }
});
