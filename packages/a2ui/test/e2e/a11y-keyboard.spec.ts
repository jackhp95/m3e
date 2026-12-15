/**
 * Keyboard-only operation: every interaction below uses `page.keyboard` alone (Tab to reach a control, then keys),
 * never the pointer. Covered: Modal (focus moves in, stays in, Escape closes and focus returns), Tabs, ChoicePicker
 * in every style, DateTimeInput, Select, and the menus (Menu, SplitButton, FabMenu).
 */
import type { Page } from "@playwright/test";

import { expect, test, type A2ui } from "./fixtures";
import { createM3eSurface, createSurface, expectAction, submit, type Spec } from "./surface";

/** Presses Tab until `check` reports the focused element is the wanted one (at most `limit` times). */
const tabTo = async (page: Page, description: string, check: () => Promise<boolean>, limit = 25): Promise<void> => {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    if (await check()) return;
  }
  throw new Error(`keyboard: could not Tab to ${description} in ${limit} presses`);
};

/** The element with keyboard focus (piercing shadow roots) matches `selector`, or is inside a match. */
const focusIn = (page: Page, selector: string) => () =>
  page.evaluate((s) => {
    let active: Element | null = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    return !!active?.closest(s) || !!(active?.getRootNode() as ShadowRoot | undefined)?.host?.closest?.(s);
  }, selector);

const ev = (name: string, context?: Record<string, unknown>) => ({ event: { name, ...(context ? { context } : {}) } });
const text = (id: string, t: string): Spec => ({ id, component: "Text", text: t });
const options = [
  { label: "Red", value: "red" },
  { label: "Green", value: "green" },
  { label: "Blue", value: "blue" },
];

const open = async (a2ui: A2ui, messages: ReturnType<typeof createSurface>) => {
  await a2ui.process(messages);
  await a2ui.settled();
  await a2ui.clearOutbound();
};

test.describe("keyboard only", () => {
  test("Modal: Enter on the trigger opens it, focus stays inside, Escape closes and returns focus", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(
      a2ui,
      createSurface("modal", [
        { id: "root", component: "Modal", trigger: "open", content: "body" },
        { id: "open", component: "Button", child: "ol", action: ev("opened") },
        text("ol", "Open dialog"),
        { id: "body", component: "Column", children: ["name", "ok"] },
        { id: "name", component: "TextField", label: "Your name", value: { "@path": "/name" } },
        ...submit({ name: { "@path": "/name" } }, "ok", "confirmed"),
      ], { name: "" }),
    );
    await tabTo(page, "the trigger", focusIn(page, "m3e-a2ui-modal .trigger"));
    await page.keyboard.press("Enter");
    await expect(page.locator("m3e-dialog")).toHaveAttribute("open", "");
    await expect(page.getByRole("dialog")).toBeVisible();
    // Focus moved into the dialog and cannot leave it with Tab or Shift+Tab.
    await expect.poll(focusIn(page, "m3e-dialog")).toBe(true);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await focusIn(page, "m3e-dialog")(), `Tab ${i + 1} stays in the dialog`).toBe(true);
    }
    await page.keyboard.press("Shift+Tab");
    expect(await focusIn(page, "m3e-dialog")()).toBe(true);
    // The content is operable: type into the field, then confirm with Enter on the button.
    await page.getByRole("textbox", { name: "Your name" }).focus();
    await page.keyboard.type("Grace");
    await expect.poll(() => a2ui.dataModel("modal")).toEqual({ name: "Grace" });
    await tabTo(page, "the Submit button", focusIn(page, "m3e-a2ui-button"), 6);
    await a2ui.clearOutbound();
    await page.keyboard.press("Enter");
    await expectAction(a2ui, { name: "confirmed", surfaceId: "modal", sourceComponentId: "ok", context: { name: "Grace" } });
    await page.keyboard.press("Escape");
    await expect(page.locator("m3e-dialog")).not.toHaveAttribute("open", "");
    await expect.poll(focusIn(page, "m3e-a2ui-modal .trigger"), { message: "focus returns to the trigger" }).toBe(true);
  });

  test("Tabs: arrow keys, Home and End move the selection and show the panel", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(
      a2ui,
      createSurface("tabs", [
        { id: "root", component: "Tabs", tabs: [{ title: "One", child: "p1" }, { title: "Two", child: "p2" }, { title: "Three", child: "p3" }] },
        text("p1", "panel one"),
        text("p2", "panel two"),
        text("p3", "panel three"),
      ]),
    );
    await tabTo(page, "the tab list", focusIn(page, "m3e-tab"));
    const selected = () => page.getByRole("tab", { selected: true }).textContent();
    expect((await selected())?.trim()).toBe("One");
    // Arrow keys move focus between tabs; Enter or Space activates the focused one (manual activation).
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Two" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "Two" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("panel two", { exact: true })).toBeVisible();
    await page.keyboard.press("End");
    await expect(page.getByRole("tab", { name: "Three" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("tab", { name: "Three" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("panel three", { exact: true })).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page.getByRole("tab", { name: "One" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: "One" })).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "Three" })).toBeFocused(); // wraps
    // Tab leaves the tab list for the panel.
    await page.keyboard.press("Tab");
    expect(await focusIn(page, "m3e-tab")()).toBe(false);
  });

  test.describe("ChoicePicker", () => {
    const picker = (props: Record<string, unknown>) => [
      { id: "root", component: "Column", children: ["pick", "submit"] },
      { id: "pick", component: "ChoicePicker", label: "Colour", options, value: { "@path": "/colour" }, ...props },
      ...submit({ colour: { "@path": "/colour" } }),
    ];

    test("mutuallyExclusive: arrow keys move and select the radio", async ({ a2ui }) => {
      const { page } = a2ui;
      await open(a2ui, createSurface("radio", picker({ variant: "mutuallyExclusive" }), { colour: ["red"] }));
      await tabTo(page, "the radio group", focusIn(page, "m3e-radio"));
      await page.keyboard.press("ArrowDown");
      await expect.poll(() => a2ui.dataModel("radio")).toEqual({ colour: ["green"] });
      await page.keyboard.press("ArrowDown");
      await expect.poll(() => a2ui.dataModel("radio")).toEqual({ colour: ["blue"] });
      await expect(page.getByRole("radio", { name: "Blue" })).toBeChecked();
    });

    test("multipleSelection: Space toggles each checkbox in Tab order", async ({ a2ui }) => {
      const { page } = a2ui;
      await open(a2ui, createSurface("multi", picker({ variant: "multipleSelection" }), { colour: [] }));
      await tabTo(page, "the first checkbox", focusIn(page, "m3e-checkbox"));
      await page.keyboard.press("Space");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["red", "blue"] });
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Space");
      await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["blue"] });
    });

    test("chips (multiple): Enter and Space toggle the focused chip", async ({ a2ui }) => {
      const { page } = a2ui;
      await open(a2ui, createSurface("chips", picker({ variant: "multipleSelection", displayStyle: "chips" }), { colour: [] }));
      await tabTo(page, "a chip", focusIn(page, "m3e-filter-chip"));
      await page.keyboard.press("Enter");
      await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["red"] });
      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["red", "green"] });
      await page.keyboard.press("Enter");
      await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["red"] });
    });

    test("chips (mutuallyExclusive): choosing replaces the selection", async ({ a2ui }) => {
      const { page } = a2ui;
      await open(a2ui, createSurface("chips1", picker({ variant: "mutuallyExclusive", displayStyle: "chips" }), { colour: ["red"] }));
      await tabTo(page, "a chip", focusIn(page, "m3e-filter-chip"));
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Space");
      await expect.poll(() => a2ui.dataModel("chips1")).toEqual({ colour: ["green"] });
    });

    for (const variant of ["mutuallyExclusive", "multipleSelection"] as const) {
      test(`filterable (${variant}): type to filter, ArrowDown and Enter choose`, async ({ a2ui }) => {
        const { page } = a2ui;
        await open(a2ui, createSurface(`filter-${variant}`, picker({ variant, filterable: true }), { colour: [] }));
        await tabTo(page, "the combobox", focusIn(page, variant === "multipleSelection" ? "m3e-input-chip-set" : "m3e-combobox"));
        if (variant === "multipleSelection") {
          await page.keyboard.press("Enter"); // m3e's chip set hands focus to its input on the first key and drops it
          await expect.poll(() => page.evaluate(() => { let a: Element | null = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a?.tagName; })).toBe("INPUT");
        }
        const focusedValue = () =>
          page.evaluate(() => { let a: Element | null = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return (a as HTMLInputElement | null)?.value ?? ""; });
        // Type the filter; m3e's input-chip-set can still drop a keystroke right after taking focus (see
        // the README), so a user who sees an empty field types again.
        await expect(async () => {
          if ((await focusedValue()) === "") await page.keyboard.type("g"); // only Green contains a "g"
          expect(await focusedValue()).toBe("g");
        }).toPass({ intervals: [100, 250, 500], timeout: 5000 });
        // m3e's input-chip-set sometimes leaves the popup closed after the filter keystroke (an upstream
        // quirk, see the README). ARIA combobox keyboarding: ArrowDown opens the popup and then moves to
        // the first option, so a keyboard user presses it until an option is active (aria-activedescendant
        // on the focused input); Enter before that would choose nothing.
        const activeDescendant = () =>
          page.evaluate(() => { let a: Element | null = document.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a?.getAttribute("aria-activedescendant") ?? ""; });
        await expect(async () => {
          await page.keyboard.press("ArrowDown");
          expect(await activeDescendant()).not.toBe("");
        }).toPass({ intervals: [100, 250, 500], timeout: 5000 });
        await expect(page.getByRole("option")).toHaveCount(1); // the filter left only Green
        await page.keyboard.press("Enter");
        await expect.poll(() => a2ui.dataModel(`filter-${variant}`)).toEqual({ colour: ["green"] });
      });
    }
  });

  test("DateTimeInput: segments take keystrokes and the calendar opens and closes from the keyboard", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(
      a2ui,
      createSurface("dt", [
        { id: "root", component: "DateTimeInput", label: "When", enableDate: true, value: { "@path": "/when" } },
      ], { when: "2026-12-15" }),
    );
    await tabTo(page, "the month segment", async () => (await page.getByRole("spinbutton", { name: "Month", exact: true }).evaluate((el) => el.matches(":focus"))));
    // The segments are one roving Tab stop and the field does not auto-advance: ArrowRight moves month → day → year.
    await page.keyboard.type("01");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.type("20");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.type("2027");
    await expect.poll(() => a2ui.dataModel("dt")).toEqual({ when: "2027-01-20" });
    await page.keyboard.press("ArrowUp"); // year segment steps
    await expect.poll(() => a2ui.dataModel("dt")).toEqual({ when: "2028-01-20" });
    // The date picker toggle is a button in the Tab order: Enter opens the calendar, Escape closes it.
    await tabTo(page, "the calendar toggle", async () => (await page.getByRole("button", { name: /calendar|date/i }).first().evaluate((el) => el.matches(":focus"))), 4);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("Select: Enter opens the list, arrows move, Enter chooses, Escape closes", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(a2ui, createM3eSurface("sel", [{ id: "root", component: "Select", label: "Letter", options: [{ label: "Alpha", value: "a" }, { label: "Beta", value: "b" }, { label: "Gamma", value: "c" }], value: { "@path": "/v" } }], { v: "a" }));
    await tabTo(page, "the select", focusIn(page, "m3e-dropdown"));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect.poll(() => a2ui.dataModel("sel")).toEqual({ v: "c" });
    await expect(page.getByRole("listbox")).toBeHidden();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect.poll(focusIn(page, "m3e-dropdown"), { message: "focus stays on the select" }).toBe(true);
  });

  test("Menu: Enter on the trigger opens it, arrows move, Enter runs the item, Escape closes", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(
      a2ui,
      createM3eSurface("menu", [
        { id: "root", component: "Menu", trigger: "t", items: [{ label: "Cut", action: ev("cut") }, { label: "Copy", action: ev("copy") }, { label: "Paste", action: ev("paste") }] },
        { id: "t", component: "Button", child: "tl", action: ev("opened") },
        text("tl", "Edit"),
      ]),
    );
    await tabTo(page, "the trigger", focusIn(page, "m3e-a2ui-menu .trigger"));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await a2ui.clearOutbound();
    // m3e moves focus to the first item a moment after opening; the next ArrowDown goes to the second.
    await expect.poll(focusIn(page, "m3e-menu")).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expectAction(a2ui, { name: "copy", surfaceId: "menu", sourceComponentId: "root", context: {} });
    await expect(page.getByRole("menu")).toBeHidden();
    await expect.poll(focusIn(page, "m3e-a2ui-menu .trigger"), { message: "focus returns to the trigger after an item runs" }).toBe(true);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect.poll(focusIn(page, "m3e-a2ui-menu .trigger"), { message: "focus returns to the trigger" }).toBe(true);
  });

  test("SplitButton: Enter on the chevron opens the menu; an item runs with Enter", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(a2ui, createM3eSurface("split", [{ id: "root", component: "SplitButton", label: "Save", action: ev("save"), items: [{ label: "Save as", action: ev("save_as") }, { label: "Save all", action: ev("save_all") }] }]));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expectAction(a2ui, { name: "save", surfaceId: "split", sourceComponentId: "root", context: {} });
    await a2ui.clearOutbound();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "More Save options" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await expect.poll(focusIn(page, "m3e-menu")).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expectAction(a2ui, { name: "save_all", surfaceId: "split", sourceComponentId: "root", context: {} });
  });

  test("FabMenu: Enter opens the menu, arrows move, Enter runs the item, Escape closes", async ({ a2ui }) => {
    const { page } = a2ui;
    await open(
      a2ui,
      createM3eSurface("fm", [{ id: "root", component: "FabMenu", label: "Actions", icon: "add", items: [{ label: "Compose", icon: "edit", action: ev("compose") }, { label: "Upload", icon: "upload", action: ev("upload") }] }]),
    );
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Actions" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Compose" })).toBeVisible();
    await expect.poll(focusIn(page, "m3e-fab-menu")).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect.poll(() => a2ui.outbound().then((o) => o.length)).toBe(1);
    const [message] = await a2ui.outbound();
    expect((message as { action: { name: string } }).action.name).toMatch(/^(compose|upload)$/);
    await a2ui.clearOutbound();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem", { name: "Compose" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitem", { name: "Compose" })).toBeHidden();
  });
});
