/**
 * Gate B for the M3E catalog, part 1: each input component of the catalog driven with real keyboard and
 * pointer input (no programmatic property sets). After the input the data model is asserted; where the
 * component binds to a data path, the exact outbound action of a Submit button that reads it is asserted too.
 */
import { expect, test, type A2ui } from "./fixtures";
import { createM3eSurface, expectAction, submit, type Spec } from "./surface";

const OPTIONS = [
  { label: "Alpha", value: "a" },
  { label: "Beta", value: "b" },
  { label: "Gamma", value: "c" },
];

/** `component` as the only child of a Column next to a Submit button whose action carries `context`. */
const withSubmit = (component: Spec, context: Record<string, unknown>): Spec[] => [
  { id: "root", component: "Column", children: [component.id, "submit"] },
  component,
  ...submit(context),
];

const open = async (a2ui: A2ui, id: string, components: Spec[], data: Record<string, unknown>) => {
  await a2ui.process(createM3eSurface(id, components, data));
  await a2ui.settled();
};

/** Presses Submit and asserts the exact outbound action. */
const submitted = async (a2ui: A2ui, surfaceId: string, context: Record<string, unknown>) => {
  await a2ui.clearOutbound();
  await a2ui.page.getByRole("button", { name: "Submit" }).click();
  await expectAction(a2ui, { name: "submit", surfaceId, sourceComponentId: "submit", context });
};

test.describe("m3e inputs", () => {
  test("Switch: a click toggles the data model", async ({ a2ui }) => {
    await open(a2ui, "sw", withSubmit({ id: "c", component: "Switch", label: "Notifications", value: { "@path": "/on" } }, { on: { "@path": "/on" } }), { on: false });
    const control = a2ui.page.getByRole("switch", { name: "Notifications" });
    await control.click();
    await expect.poll(() => a2ui.dataModel("sw")).toEqual({ on: true });
    await submitted(a2ui, "sw", { on: true });
    await control.click();
    await expect.poll(() => a2ui.dataModel("sw")).toEqual({ on: false });
  });

  test("Select: opening the list and choosing an option writes its value", async ({ a2ui }) => {
    await open(a2ui, "sel", withSubmit({ id: "c", component: "Select", label: "Letter", options: OPTIONS, value: { "@path": "/v" } }, { v: { "@path": "/v" } }), { v: "a" });
    await a2ui.page.locator("m3e-dropdown").click();
    await a2ui.page.getByRole("option", { name: "Gamma" }).click();
    await expect.poll(() => a2ui.dataModel("sel")).toEqual({ v: "c" });
    await submitted(a2ui, "sel", { v: "c" });
  });

  test("Combobox: typing filters the options and choosing one writes its value", async ({ a2ui }) => {
    await open(a2ui, "cb", withSubmit({ id: "c", component: "Combobox", label: "Letter", options: OPTIONS, value: { "@path": "/v" } }, { v: { "@path": "/v" } }), { v: "" });
    const input = a2ui.page.getByRole("combobox").first();
    await input.click();
    await input.pressSequentially("Bet");
    await a2ui.page.getByRole("option", { name: "Beta" }).click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ v: "b" });
    await submitted(a2ui, "cb", { v: "b" });
  });

  test("NumberField: typing and the arrow keys write numbers", async ({ a2ui }) => {
    await open(a2ui, "num", withSubmit({ id: "c", component: "NumberField", label: "Quantity", min: 0, max: 99, step: 2, value: { "@path": "/n" } }, { n: { "@path": "/n" } }), { n: 3 });
    const input = a2ui.page.getByRole("spinbutton", { name: "Quantity" });
    await input.fill("10");
    await expect.poll(() => a2ui.dataModel("num")).toEqual({ n: 10 });
    await input.press("ArrowUp");
    await expect.poll(() => a2ui.dataModel("num")).toEqual({ n: 12 });
    await submitted(a2ui, "num", { n: 12 });
  });

  test("RadioGroup: choosing a radio writes its option value", async ({ a2ui }) => {
    await open(a2ui, "rg", withSubmit({ id: "c", component: "RadioGroup", label: "Size", options: OPTIONS, value: { "@path": "/v" } }, { v: { "@path": "/v" } }), { v: "a" });
    await a2ui.page.getByRole("radio", { name: "Beta" }).click();
    await expect.poll(() => a2ui.dataModel("rg")).toEqual({ v: "b" });
    await a2ui.page.keyboard.press("ArrowDown");
    await expect.poll(() => a2ui.dataModel("rg")).toEqual({ v: "c" });
    await submitted(a2ui, "rg", { v: "c" });
  });

  test("SegmentedButtons: single and multiple selection", async ({ a2ui }) => {
    await open(
      a2ui,
      "seg",
      [
        { id: "root", component: "Column", children: ["one", "many", "submit"] },
        { id: "one", component: "SegmentedButtons", label: "View", options: OPTIONS, value: { "@path": "/one" } },
        { id: "many", component: "SegmentedButtons", label: "Days", multiple: true, options: OPTIONS, value: { "@path": "/many" } },
        ...submit({ one: { "@path": "/one" }, many: { "@path": "/many" } }),
      ],
      { one: ["a"], many: [] },
    );
    const one = a2ui.page.locator("m3e-a2ui-segmented-buttons").nth(0);
    const many = a2ui.page.locator("m3e-a2ui-segmented-buttons").nth(1);
    await one.getByText("Beta", { exact: true }).click();
    await many.getByText("Alpha", { exact: true }).click();
    await many.getByText("Gamma", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("seg")).toEqual({ one: ["b"], many: ["a", "c"] });
    await submitted(a2ui, "seg", { one: ["b"], many: ["a", "c"] });
  });

  test("FilterChips: clicking chips selects and deselects them", async ({ a2ui }) => {
    await open(a2ui, "fc", withSubmit({ id: "c", component: "FilterChips", label: "Filters", multiple: true, options: OPTIONS, value: { "@path": "/v" } }, { v: { "@path": "/v" } }), { v: [] });
    await a2ui.page.getByText("Alpha", { exact: true }).click();
    await a2ui.page.getByText("Beta", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("fc")).toEqual({ v: ["a", "b"] });
    await a2ui.page.getByText("Alpha", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("fc")).toEqual({ v: ["b"] });
    await submitted(a2ui, "fc", { v: ["b"] });
  });

  test("InputChips: Enter turns typed text into a chip; a chip's remove button drops it", async ({ a2ui }) => {
    await open(a2ui, "ic", withSubmit({ id: "c", component: "InputChips", label: "Tags", value: { "@path": "/v" } }, { v: { "@path": "/v" } }), { v: ["red"] });
    const input = a2ui.page.getByRole("textbox", { name: "Tags" });
    await input.fill("green");
    await input.press("Enter");
    await expect.poll(() => a2ui.dataModel("ic")).toEqual({ v: ["red", "green"] });
    await a2ui.page.locator("m3e-input-chip", { hasText: "red" }).getByRole("button").click();
    await expect.poll(() => a2ui.dataModel("ic")).toEqual({ v: ["green"] });
    await submitted(a2ui, "ic", { v: ["green"] });
  });

  test("SearchBar: typing writes the query and Enter sends the action", async ({ a2ui }) => {
    await open(a2ui, "sb", [{ id: "root", component: "SearchBar", label: "Search music", value: { "@path": "/q" }, action: { event: { name: "search", context: { q: { "@path": "/q" } } } } }], { q: "" });
    const input = a2ui.page.getByRole("searchbox", { name: "Search music" });
    await input.pressSequentially("jazz");
    await expect.poll(() => a2ui.dataModel("sb")).toEqual({ q: "jazz" });
    await a2ui.clearOutbound();
    await input.press("Enter");
    await expectAction(a2ui, { name: "search", surfaceId: "sb", sourceComponentId: "root", context: { q: "jazz" } });
  });

  test("SearchView: typing writes the query", async ({ a2ui }) => {
    await open(a2ui, "sv", [{ id: "root", component: "SearchView", label: "Search places", value: { "@path": "/q" }, children: ["s1"] }, { id: "s1", component: "Text", text: "Suggestion" }], { q: "" });
    const input = a2ui.page.getByRole("searchbox", { name: "Search places" });
    await input.pressSequentially("par");
    await expect.poll(() => a2ui.dataModel("sv")).toEqual({ q: "par" });
  });

  test("Seekbar: the arrow keys move the value by its step", async ({ a2ui }) => {
    await open(a2ui, "sk", withSubmit({ id: "c", component: "Seekbar", label: "Playback", min: 0, max: 100, step: 5, value: { "@path": "/pos" } }, { pos: { "@path": "/pos" } }), { pos: 20 });
    const thumb = a2ui.page.getByRole("slider", { name: "Playback" });
    await thumb.focus();
    await thumb.press("ArrowRight");
    await expect.poll(() => a2ui.dataModel("sk")).toEqual({ pos: 25 });
    await thumb.press("End");
    await expect.poll(() => a2ui.dataModel("sk")).toEqual({ pos: 100 });
    await submitted(a2ui, "sk", { pos: 100 });
  });

  test("Calendar: choosing a day writes an ISO 8601 date", async ({ a2ui }) => {
    await open(a2ui, "cal", withSubmit({ id: "c", component: "Calendar", value: { "@path": "/d" } }, { d: { "@path": "/d" } }), { d: "2026-12-15" });
    await a2ui.page.getByRole("button", { name: /December 20, 2026/ }).click();
    await expect.poll(() => a2ui.dataModel("cal")).toEqual({ d: "2026-12-20" });
    await submitted(a2ui, "cal", { d: "2026-12-20" });
  });

  test("Chip with a value: a click toggles it and sends its action", async ({ a2ui }) => {
    await open(a2ui, "chip", [{ id: "root", component: "Chip", label: "Starred", value: { "@path": "/on" }, action: { event: { name: "starred", context: { on: { "@path": "/on" } } } } }], { on: false });
    await a2ui.page.getByText("Starred", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("chip")).toEqual({ on: true });
    await expectAction(a2ui, { name: "starred", surfaceId: "chip", sourceComponentId: "root", context: { on: true } });
  });

  test("Tree: choosing a node writes its value", async ({ a2ui }) => {
    await open(
      a2ui,
      "tree",
      withSubmit(
        { id: "c", component: "Tree", items: [{ label: "Documents", value: "docs" }, { label: "Reports", value: "reports", depth: 1 }, { label: "Photos", value: "photos" }], value: { "@path": "/sel" } },
        { sel: { "@path": "/sel" } },
      ),
      { sel: [] },
    );
    await a2ui.page.getByText("Photos", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("tree")).toEqual({ sel: ["photos"] });
    await submitted(a2ui, "tree", { sel: ["photos"] });
  });

  test("SelectionList: choosing options writes their values", async ({ a2ui }) => {
    await open(
      a2ui,
      "sl",
      withSubmit({ id: "c", component: "SelectionList", multiple: true, options: [{ label: "Wi-Fi", value: "wifi" }, { label: "Bluetooth", value: "bt" }], value: { "@path": "/sel" } }, { sel: { "@path": "/sel" } }),
      { sel: [] },
    );
    await a2ui.page.getByText("Bluetooth", { exact: true }).click();
    await a2ui.page.getByText("Wi-Fi", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("sl")).toEqual({ sel: ["wifi", "bt"] });
    await submitted(a2ui, "sl", { sel: ["wifi", "bt"] });
  });
});
