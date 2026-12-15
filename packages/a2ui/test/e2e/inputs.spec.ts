/**
 * Gate B (interaction), part 1: each input component driven with real keyboard and pointer input.
 * After the input the data model is asserted; after the click on Submit, the exact outbound action.
 */
import { expect, test } from "./fixtures";
import { createSurface, expectAction, submit } from "./surface";

test.describe("TextField", () => {
  const components = [
    { id: "root", component: "Column", children: ["short", "long", "num", "secret", "submit"] },
    { id: "short", component: "TextField", label: "Name", value: { "@path": "/name" } },
    { id: "long", component: "TextField", label: "Bio", variant: "longText", value: { "@path": "/bio" } },
    { id: "num", component: "TextField", label: "Age", variant: "number", value: { "@path": "/age" } },
    { id: "secret", component: "TextField", label: "Password", variant: "obscured", value: { "@path": "/pw" } },
    ...submit({ name: { "@path": "/name" }, bio: { "@path": "/bio" }, age: { "@path": "/age" }, pw: { "@path": "/pw" } }),
  ];

  test("all four variants write the data model and ship it in the action", async ({ a2ui }) => {
    await a2ui.process(createSurface("tf", components, { name: "", bio: "", age: "", pw: "" }));
    await a2ui.settled();
    const page = a2ui.page;

    const name = page.locator("m3e-a2ui-text-field").nth(0).getByRole("textbox");
    await name.fill("Ada Lovelace");
    const bio = page.locator("m3e-a2ui-text-field").nth(1).getByRole("textbox");
    await bio.pressSequentially("line one");
    await bio.press("Enter");
    await bio.pressSequentially("line two");
    const age = page.locator("m3e-a2ui-text-field").nth(2).getByRole("spinbutton");
    await age.fill("36");
    const pw = page.locator("m3e-a2ui-text-field").nth(3).locator("input[type=password]");
    await expect(pw).toHaveCount(1);
    await pw.fill("hunter2");

    await expect.poll(() => a2ui.dataModel("tf")).toEqual({ name: "Ada Lovelace", bio: "line one\nline two", age: "36", pw: "hunter2" });

    await a2ui.clearOutbound();
    await page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, {
      name: "submit",
      surfaceId: "tf",
      sourceComponentId: "submit",
      context: { name: "Ada Lovelace", bio: "line one\nline two", age: "36", pw: "hunter2" },
    });
  });

  test("a re-render while typing does not reset the value or move the caret", async ({ a2ui }) => {
    await a2ui.process(createSurface("caret", components.slice(0, 2).map((c, i) => (i === 0 ? { ...c, children: ["short"] } : c)), { name: "" }));
    await a2ui.settled();
    const input = a2ui.page.locator("m3e-a2ui-text-field").getByRole("textbox");
    await input.pressSequentially("abcd");
    await input.press("ArrowLeft");
    await input.press("ArrowLeft");
    await input.pressSequentially("XY");
    // Every keystroke round-trips through the data model and back into the field.
    await expect.poll(() => a2ui.dataModel("caret")).toEqual({ name: "abXYcd" });
    await expect(input).toHaveValue("abXYcd");
    const caret = await input.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]);
    expect(caret).toEqual([4, 4]);
    // An agent-side update to the same path still reaches the field.
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "caret", path: "/name", value: "from the agent" } }]);
    await expect(input).toHaveValue("from the agent");
  });

  test("@checks errors appear only after the field has been touched", async ({ a2ui }) => {
    await a2ui.process(
      createSurface(
        "chk",
        [
          { id: "root", component: "Column", children: ["email", "ok"] },
          {
            id: "email",
            component: "TextField",
            label: "Email",
            value: { "@path": "/email" },
            checks: [{ condition: { "@call": "email", args: { value: { "@path": "/email" } } }, message: "Enter a valid email" }],
          },
          ...submit({}, "ok"),
        ],
        { email: "" },
      ),
    );
    await a2ui.settled();
    const field = a2ui.page.locator("m3e-a2ui-text-field m3e-text-field");
    const message = field.locator('[slot="error"]');
    // Invalid from the start (empty), but silent until the user has touched the field.
    await expect(field).not.toHaveAttribute("error", "");
    await expect(message).toHaveCount(0);
    await field.getByRole("textbox").fill("not-an-email");
    await expect(message).toHaveText("Enter a valid email");
    await expect(field).toHaveAttribute("error", "");
    await field.getByRole("textbox").fill("ada@example.com");
    await expect(message).toHaveCount(0);
  });
});

test.describe("CheckBox", () => {
  test("clicking the box and its label toggles the data model; the action carries the value", async ({ a2ui }) => {
    await a2ui.process(
      createSurface(
        "cb",
        [
          { id: "root", component: "Column", children: ["agree", "submit"] },
          { id: "agree", component: "CheckBox", label: "I agree", value: { "@path": "/agree" } },
          ...submit({ agree: { "@path": "/agree" } }),
        ],
        { agree: false },
      ),
    );
    await a2ui.settled();
    const box = a2ui.page.locator("m3e-a2ui-checkbox m3e-checkbox");
    await box.click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: true });
    await a2ui.page.getByText("I agree").click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: false });
    await a2ui.page.getByText("I agree").click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: true });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "cb", sourceComponentId: "submit", context: { agree: true } });
  });
});

test.describe("ChoicePicker", () => {
  const options = [
    { label: "Red", value: "red" },
    { label: "Green", value: "green" },
    { label: "Blue", value: "blue" },
  ];
  const picker = (props: Record<string, unknown>) => [
    { id: "root", component: "Column", children: ["pick", "submit"] },
    { id: "pick", component: "ChoicePicker", label: "Colour", options, value: { "@path": "/colour" }, ...props },
    ...submit({ colour: { "@path": "/colour" } }),
  ];

  test("mutuallyExclusive checkbox style is a radio group", async ({ a2ui }) => {
    await a2ui.process(createSurface("radio", picker({ variant: "mutuallyExclusive" }), { colour: ["red"] }));
    await a2ui.settled();
    const radios = a2ui.page.getByRole("radio");
    await expect(radios).toHaveCount(3);
    await expect(a2ui.page.getByRole("radio", { name: "Red" })).toBeChecked();
    await a2ui.page.getByText("Blue", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("radio")).toEqual({ colour: ["blue"] });
    await expect(a2ui.page.getByRole("radio", { name: "Blue" })).toBeChecked();
    await expect(a2ui.page.getByRole("radio", { name: "Red" })).not.toBeChecked();
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "radio", sourceComponentId: "submit", context: { colour: ["blue"] } });
  });

  test("multipleSelection checkbox style adds and removes values", async ({ a2ui }) => {
    await a2ui.process(createSurface("multi", picker({ variant: "multipleSelection" }), { colour: [] }));
    await a2ui.settled();
    await a2ui.page.getByRole("checkbox", { name: "Red" }).click();
    await a2ui.page.getByRole("checkbox", { name: "Blue" }).click();
    await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["red", "blue"] });
    await a2ui.page.getByRole("checkbox", { name: "Red" }).click();
    await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["blue"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "multi", sourceComponentId: "submit", context: { colour: ["blue"] } });
  });

  test("chips select exclusively or multiply", async ({ a2ui }) => {
    await a2ui.process(createSurface("chips", picker({ variant: "multipleSelection", displayStyle: "chips" }), { colour: [] }));
    await a2ui.settled();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Green" }).click();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Red" }).click();
    await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["green", "red"] });
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Green" }).click();
    await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["red"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "chips", sourceComponentId: "submit", context: { colour: ["red"] } });
  });

  test("single-select chips replace the selection", async ({ a2ui }) => {
    await a2ui.process(createSurface("one", picker({ variant: "mutuallyExclusive", displayStyle: "chips" }), { colour: ["red"] }));
    await a2ui.settled();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Blue" }).click();
    await expect.poll(() => a2ui.dataModel("one")).toEqual({ colour: ["blue"] });
  });

  test("chips follow an updateDataModel that replaces the array", async ({ a2ui }) => {
    await a2ui.process(createSurface("follow", picker({ variant: "multipleSelection", displayStyle: "chips" }), { colour: ["red"] }));
    await a2ui.settled();
    const selected = () =>
      a2ui.page.locator("m3e-filter-chip").evaluateAll((chips) => chips.map((c) => [c.textContent!.trim(), (c as HTMLElement & { selected: boolean }).selected]));
    await expect.poll(selected).toEqual([["Red", true], ["Green", false], ["Blue", false]]);
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "follow", path: "/colour", value: ["green", "blue"] } }]);
    await expect.poll(selected).toEqual([["Red", false], ["Green", true], ["Blue", true]]);
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "follow", path: "/colour", value: [] } }]);
    await expect.poll(selected).toEqual([["Red", false], ["Green", false], ["Blue", false]]);
  });

  test("filterable is a combobox that filters as you type", async ({ a2ui }) => {
    await a2ui.process(createSurface("filter", picker({ variant: "multipleSelection", filterable: true }), { colour: [] }));
    await a2ui.settled();
    const combo = a2ui.page.locator("m3e-combobox");
    const input = combo.getByRole("combobox");
    await input.click();
    await input.pressSequentially("gr");
    const visibleOptions = a2ui.page.getByRole("option");
    await expect(visibleOptions).toHaveCount(1);
    await visibleOptions.first().click();
    await expect.poll(() => a2ui.dataModel("filter")).toEqual({ colour: ["green"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "filter", sourceComponentId: "submit", context: { colour: ["green"] } });
  });
});
