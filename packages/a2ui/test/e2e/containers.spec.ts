/** Gate B (interaction), part 2: Tabs and Modal, plus the plan's streaming review focus. */
import { expect, test } from "./fixtures";
import { createSurface, expectAction, submit } from "./surface";

test.describe("Tabs", () => {
  test("clicking a tab shows its panel; a button inside it dispatches its action", async ({ a2ui }) => {
    await a2ui.process(
      createSurface("tabs", [
        {
          id: "root",
          component: "Tabs",
          tabs: [
            { title: "First", child: "one" },
            { title: "Second", child: "two" },
          ],
        },
        { id: "one", component: "Text", text: "first panel" },
        { id: "two", component: "Column", children: ["two_text", "go"] },
        { id: "two_text", component: "Text", text: "second panel" },
        ...submit({ tab: "second" }, "go", "chose_second"),
      ]),
    );
    await a2ui.settled();
    const page = a2ui.page;
    await expect(page.getByRole("tab", { name: "First" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("first panel")).toBeVisible();
    await expect(page.getByText("second panel")).toHaveCount(0); // hidden tabs are not mounted

    await page.getByRole("tab", { name: "Second" }).click();
    await expect(page.getByRole("tab", { name: "Second" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("second panel")).toBeVisible();
    await expect(page.getByText("first panel")).toBeHidden();

    await page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "chose_second", surfaceId: "tabs", sourceComponentId: "go", context: { tab: "second" } });

    await page.getByRole("tab", { name: "First" }).click();
    await expect(page.getByText("first panel")).toBeVisible();
  });
});

test.describe("Modal", () => {
  const modal = (triggerAction: boolean) => [
    { id: "root", component: "Modal", trigger: "open", content: "body" },
    {
      id: "open",
      component: "Button",
      child: "open_label",
      // Button requires an action in the Basic schema; the second test just ignores it.
      action: { event: { name: triggerAction ? "opened_modal" : "opened_quietly", context: { via: "trigger" } } },
    },
    { id: "open_label", component: "Text", text: "Open dialog" },
    { id: "body", component: "Column", children: ["note", "name_field", "ok"] },
    { id: "note", component: "Text", text: "Dialog content" },
    { id: "name_field", component: "TextField", label: "Your name", value: { "@path": "/name" } },
    ...submit({ name: { "@path": "/name" } }, "ok", "confirmed"),
  ];

  test("a trigger Button keeps its own action and also opens the dialog", async ({ a2ui }) => {
    await a2ui.process(createSurface("modal", modal(true), { name: "" }));
    await a2ui.settled();
    const page = a2ui.page;
    await expect(page.getByText("Dialog content")).toHaveCount(0); // content mounts only while open
    await page.getByRole("button", { name: "Open dialog" }).click();
    await expectAction(a2ui, { name: "opened_modal", surfaceId: "modal", sourceComponentId: "open", context: { via: "trigger" } });
    await expect(page.locator("m3e-dialog")).toHaveAttribute("open", "");
    await expect(page.getByText("Dialog content")).toBeVisible();
  });

  test("content is interactive and the dialog closes", async ({ a2ui }) => {
    await a2ui.process(createSurface("modal2", modal(false), { name: "" }));
    await a2ui.settled();
    const page = a2ui.page;
    await page.getByRole("button", { name: "Open dialog" }).click();
    await page.getByRole("textbox", { name: "Your name" }).fill("Grace");
    await expect.poll(() => a2ui.dataModel("modal2")).toEqual({ name: "Grace" });
    await a2ui.clearOutbound();
    await page.locator("m3e-dialog m3e-button").filter({ hasText: "Submit" }).click();
    await expectAction(a2ui, { name: "confirmed", surfaceId: "modal2", sourceComponentId: "ok", context: { name: "Grace" } });

    await page.keyboard.press("Escape");
    await expect(page.locator("m3e-dialog")).not.toHaveAttribute("open", "");
    await expect(page.getByText("Dialog content")).toHaveCount(0);
    // It can be opened again, and the typed value is still in the data model.
    await page.getByRole("button", { name: "Open dialog" }).click();
    await expect(page.getByRole("textbox", { name: "Your name" })).toHaveValue("Grace");
  });
});

test.describe("streaming", () => {
  const fields = (extra: object[] = []) => [
    { id: "root", component: "Column", children: ["first", ...extra.map((c) => (c as { id: string }).id)] },
    { id: "first", component: "TextField", label: "First", value: { "@path": "/first" } },
    ...extra,
  ];

  test("data that arrives with the components is never painted as an empty field", async ({ a2ui }) => {
    await a2ui.page.evaluate(() => {
      const w = window as unknown as { seenValues: Set<string>; sampling: boolean };
      w.seenValues = new Set();
      w.sampling = true;
      const sample = () => {
        document.querySelectorAll("m3e-text-field").forEach((f) => w.seenValues.add((f as HTMLInputElement).value));
        if (w.sampling) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await a2ui.process(createSurface("flash", fields(), { first: "Ada" }));
    await a2ui.settled();
    await expect(a2ui.page.locator("m3e-text-field")).toHaveCount(1);
    // Let a few painted frames pass before judging.
    await a2ui.page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const seen = await a2ui.page.evaluate(() => {
      (window as unknown as { sampling: boolean }).sampling = false;
      return [...(window as unknown as { seenValues: Set<string> }).seenValues];
    });
    expect(seen).toEqual(["Ada"]);
  });

  test("a child that has not arrived yet renders nothing, then appears in place", async ({ a2ui }) => {
    await a2ui.process([
      { version: "1.0", createSurface: { surfaceId: "late", catalogId: "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json" } },
      { version: "1.0", updateDataModel: { surfaceId: "late", path: "/", value: { first: "Ada", second: "Lovelace" } } },
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "late",
          components: [
            { id: "root", component: "Column", children: ["first", "second"] },
            { id: "first", component: "TextField", label: "First", value: { "@path": "/first" } },
          ],
        },
      },
    ]);
    await a2ui.settled();
    await expect(a2ui.page.locator("m3e-a2ui-text-field")).toHaveCount(1); // no empty shell for "second"
    await a2ui.process([
      {
        version: "1.0",
        updateComponents: {
          surfaceId: "late",
          components: [{ id: "second", component: "TextField", label: "Second", value: { "@path": "/second" } }],
        },
      },
    ]);
    await expect(a2ui.page.locator("m3e-a2ui-text-field")).toHaveCount(2);
    await expect(a2ui.page.locator("m3e-a2ui-text-field").nth(1).getByRole("textbox")).toHaveValue("Lovelace");
  });
});
