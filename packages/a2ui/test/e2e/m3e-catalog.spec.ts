/**
 * The full M3E catalog (Gate A for catalog `https://jackhp95.github.io/m3e/a2ui/catalog.json`): one committed
 * example surface per catalog component (test/fixtures/m3e/<Component>.json, same format as the official
 * examples) renders in real Chromium with no console errors or unresolved components, with its root's
 * M3E-backed element, and with every string the fixture's JSON describes (`m3eRules` in
 * test/harness/expect-rendered.ts; tabs selected, modals opened).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expectRendered, m3eRules } from "../harness/expect-rendered";
import { expect, test, type A2uiMessage } from "./fixtures";
import { PACKAGE_ROOT } from "./paths";

const FIXTURES = join(PACKAGE_ROOT, "test", "fixtures", "m3e");
const doc = JSON.parse(readFileSync(join(PACKAGE_ROOT, "catalog.json"), "utf8")) as { catalogId: string; components: Record<string, unknown> };
const tagFor = (name: string) => `m3e-a2ui-${name.replace(/[A-Z]/g, (c, i: number) => (i ? "-" : "") + c.toLowerCase())}`;
const files = readdirSync(FIXTURES).filter((f) => f.endsWith(".json")).sort();

/** Basic components keep their M1 elements (see mapping.json); the others get `m3e-a2ui-<kebab>`. */
const mapping = JSON.parse(readFileSync(join(PACKAGE_ROOT, "mapping.json"), "utf8")) as { components: Record<string, { element: string }> };
const elementFor = (name: string) => mapping.components[name]?.element ?? tagFor(name);

test.describe("m3e catalog examples", () => {
  test("there is one fixture per catalog component", () => {
    expect(files.map((f) => f.replace(/\.json$/, ""))).toEqual(Object.keys(doc.components).sort());
  });

  for (const file of files) {
    const name = file.replace(/\.json$/, "");
    test(`${name}`, async ({ a2ui }) => {
      const { messages } = JSON.parse(readFileSync(join(FIXTURES, file), "utf8")) as { messages: A2uiMessage[] };
      const create = messages[0]!.createSurface as { catalogId: string };
      expect(create.catalogId).toBe(doc.catalogId);

      await a2ui.process(messages);
      await a2ui.settled();

      await expect.poll(() => a2ui.renderedTags(), { message: `<${elementFor(name)}> rendered` }).toContain(elementFor(name));
      const tags = await a2ui.renderedTags();
      expect(tags.filter((t) => t.startsWith("a2ui-") && t !== "a2ui-surface"), "stock a2ui-* elements").toEqual([]);
      await expectRendered(a2ui, messages, { rules: m3eRules });
      expect(await a2ui.page.locator("a2ui-surface").allTextContents()).not.toContain("Error rendering surface");
      expect(
        a2ui.warnings.filter((w) => /not found|missing tagName|unresolved|unknown component/i.test(w)),
        "unresolved-component warnings",
      ).toEqual([]);
    });
  }
});
