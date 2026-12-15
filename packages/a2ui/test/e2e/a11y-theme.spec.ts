/**
 * Theming comes from `<m3e-theme>` alone: on every M3E-catalog surface, in light and dark, no stylesheet
 * (document, adopted, or in any shadow root), inline style or computed custom property uses a stock `--a2ui-*`
 * variable, and the scheme really changes the colours the components resolve (so the check is not vacuous).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type A2uiMessage } from "./fixtures";
import { PACKAGE_ROOT } from "./paths";

const dir = join(PACKAGE_ROOT, "test", "fixtures", "m3e");

test.describe("no stock --a2ui-* variables", () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    test(`m3e/${file.replace(/\.json$/, "")}`, async ({ a2ui }) => {
      const { messages } = JSON.parse(readFileSync(join(dir, file), "utf8")) as { messages: A2uiMessage[] };
      await a2ui.process(messages);
      await a2ui.settled();
      const found = await a2ui.page.evaluate(() => {
        const hits: string[] = [];
        const sheetText = (sheet: CSSStyleSheet) => {
          try {
            return [...sheet.cssRules].map((r) => r.cssText).join("\n");
          } catch {
            return "";
          }
        };
        const visit = (root: Document | ShadowRoot) => {
          for (const sheet of [...root.styleSheets, ...root.adoptedStyleSheets]) if (/--a2ui-/.test(sheetText(sheet))) hits.push(`stylesheet in ${root instanceof Document ? "document" : (root.host as Element).tagName.toLowerCase()}`);
          for (const el of root.querySelectorAll("*")) {
            if (/--a2ui-/.test(el.getAttribute("style") ?? "")) hits.push(`inline style on ${el.tagName.toLowerCase()}`);
            if (el.shadowRoot) visit(el.shadowRoot);
            const computed = getComputedStyle(el);
            for (let i = 0; i < computed.length; i++) if (computed[i].startsWith("--a2ui-")) hits.push(`${computed[i]} on ${el.tagName.toLowerCase()}`);
          }
        };
        visit(document);
        return [...new Set(hits)];
      });
      expect(found).toEqual([]);
    });
  }

  test("the scheme drives the colours (light and dark resolve differently)", async ({ a2ui }) => {
    const { messages } = JSON.parse(readFileSync(join(dir, "Card.json"), "utf8")) as { messages: A2uiMessage[] };
    await a2ui.process(messages);
    await a2ui.settled();
    const background = () => a2ui.page.evaluate(() => getComputedStyle(document.querySelector("m3e-theme")!).getPropertyValue("--md-sys-color-background").trim());
    await a2ui.page.evaluate(() => window.a2uiHarness.theme({ scheme: "light" }));
    await expect.poll(background).not.toBe("");
    const light = await background();
    await a2ui.page.evaluate(() => window.a2uiHarness.theme({ scheme: "dark" }));
    await expect.poll(background).not.toBe(light);
  });
});
