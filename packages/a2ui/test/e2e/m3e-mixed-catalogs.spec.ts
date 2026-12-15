/**
 * One surface that mixes catalogs: its default catalog is Basic and two components opt into the M3E
 * catalog with `@catalogId`. Both catalogs' inputs render and bind to the same data model.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expectRendered, m3eRules } from "../harness/expect-rendered";
import { expect, test, type A2uiMessage } from "./fixtures";
import { PACKAGE_ROOT } from "./paths";
import { expectAction } from "./surface";

const { messages } = JSON.parse(readFileSync(join(PACKAGE_ROOT, "test", "fixtures", "mixed", "basic-and-m3e.json"), "utf8")) as { messages: A2uiMessage[] };

test("a Basic-catalog surface with M3E-catalog components renders and binds both", async ({ a2ui }) => {
  await a2ui.process(messages);
  await a2ui.settled();
  await expect.poll(() => a2ui.renderedTags()).toEqual(expect.arrayContaining(["m3e-a2ui-text-field", "m3e-a2ui-switch", "m3e-a2ui-select", "m3e-a2ui-button"]));
  await expectRendered(a2ui, messages, { rules: m3eRules });
  expect(a2ui.warnings.filter((w) => /not found|missing tagName|unresolved|unknown component/i.test(w))).toEqual([]);

  const { page } = a2ui;
  await page.getByRole("textbox", { name: "Name" }).fill("Ada");
  await page.getByRole("switch", { name: "Newsletter" }).click();
  await page.locator("m3e-dropdown").click();
  await page.getByRole("option", { name: "Pro" }).click();
  await expect.poll(() => a2ui.dataModel("mixed")).toEqual({ name: "Ada", news: true, plan: "pro" });

  await a2ui.clearOutbound();
  await page.getByRole("button", { name: "Sign up" }).click();
  await expectAction(a2ui, { name: "signup", surfaceId: "mixed", sourceComponentId: "submit", context: { name: "Ada", news: true, plan: "pro" } });
});
