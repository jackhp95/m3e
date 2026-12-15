/**
 * Gate B for the M3E catalog, part 2: every component that emits an action or navigates, driven with real
 * pointer and keyboard input. Each test asserts the data model where the component writes one and the exact
 * outbound action (name, surface, source component id, resolved context).
 */
import { expect, test, type A2ui } from "./fixtures";
import { createM3eSurface, expectAction, type Spec } from "./surface";

const ev = (name: string, context?: Record<string, unknown>) => ({ event: { name, ...(context ? { context } : {}) } });
const text = (id: string, t: string): Spec => ({ id, component: "Text", text: t });
const nav = [
  { label: "Home", icon: "home", value: "home" },
  { label: "Search", icon: "search", value: "search" },
  { label: "Library", icon: "library_music", value: "lib" },
];

const open = async (a2ui: A2ui, id: string, components: Spec[], data: Record<string, unknown> = {}) => {
  await a2ui.process(createM3eSurface(id, components, data));
  await a2ui.settled();
  await a2ui.clearOutbound();
};

const sent = (a2ui: A2ui, surfaceId: string, name: string, sourceComponentId: string, context: Record<string, unknown> = {}) =>
  expectAction(a2ui, { name, surfaceId, sourceComponentId, context });

test.describe("m3e actions", () => {
  test("IconButton: a click sends its action; a toggle writes `selected`", async ({ a2ui }) => {
    await open(a2ui, "ib", [
      { id: "root", component: "Row", children: ["plain", "toggle"] },
      { id: "plain", component: "IconButton", label: "Favourite", icon: "favorite", action: ev("fav", { n: 1 }) },
      { id: "toggle", component: "IconButton", label: "Bookmark", icon: "bookmark", toggle: true, selected: { "@path": "/on" }, action: ev("bookmark") },
    ], { on: false });
    await a2ui.page.getByRole("button", { name: "Favourite" }).click();
    await sent(a2ui, "ib", "fav", "plain", { n: 1 });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Bookmark" }).click();
    await expect.poll(() => a2ui.dataModel("ib")).toEqual({ on: true });
    await sent(a2ui, "ib", "bookmark", "toggle");
  });

  test("Fab: a click sends its action", async ({ a2ui }) => {
    await open(a2ui, "fab", [{ id: "root", component: "Fab", label: "Create", icon: "add", extended: true, action: ev("create") }]);
    await a2ui.page.getByRole("button", { name: "Create" }).click();
    await sent(a2ui, "fab", "create", "root");
  });

  test("FabMenu: open the menu, choose an item", async ({ a2ui }) => {
    await open(a2ui, "fm", [
      { id: "root", component: "FabMenu", label: "Actions", icon: "add", items: [{ label: "Compose", icon: "edit", action: ev("compose") }, { label: "Upload", icon: "upload", action: ev("upload") }] },
    ]);
    await a2ui.page.getByRole("button", { name: "Actions" }).click();
    await a2ui.page.getByRole("menuitem", { name: "Upload" }).click();
    await sent(a2ui, "fm", "upload", "root");
  });

  test("ButtonGroup: each button sends its own action", async ({ a2ui }) => {
    await open(a2ui, "bg", [
      { id: "root", component: "ButtonGroup", children: ["b1", "b2"] },
      { id: "b1", component: "Button", child: "l1", action: ev("one") },
      text("l1", "One"),
      { id: "b2", component: "Button", child: "l2", action: ev("two") },
      text("l2", "Two"),
    ]);
    await a2ui.page.getByRole("button", { name: "Two" }).click();
    await sent(a2ui, "bg", "two", "b2");
  });

  test("SplitButton: the main button and a menu item send different actions", async ({ a2ui }) => {
    await open(a2ui, "split", [
      { id: "root", component: "SplitButton", label: "Save", action: ev("save"), items: [{ label: "Save as", action: ev("save_as") }, { label: "Save all", action: ev("save_all") }] },
    ]);
    await a2ui.page.getByRole("button", { name: "Save", exact: true }).click();
    await sent(a2ui, "split", "save", "root");
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "More Save options" }).click();
    await a2ui.page.getByRole("menuitem", { name: "Save all" }).click();
    await sent(a2ui, "split", "save_all", "root");
  });

  test("Chip, SuggestionChip and ChipSet: a click sends the chip's action", async ({ a2ui }) => {
    await open(a2ui, "chips", [
      { id: "root", component: "ChipSet", children: ["assist", "suggest"] },
      { id: "assist", component: "Chip", label: "Add to calendar", icon: "event", action: ev("assist", { k: "a" }) },
      { id: "suggest", component: "SuggestionChip", label: "Try a demo", action: ev("demo") },
    ]);
    await a2ui.page.locator("m3e-assist-chip", { hasText: "Add to calendar" }).click();
    await sent(a2ui, "chips", "assist", "assist", { k: "a" });
    await a2ui.clearOutbound();
    await a2ui.page.locator("m3e-suggestion-chip", { hasText: "Try a demo" }).click();
    await sent(a2ui, "chips", "demo", "suggest");
  });

  test("Menu: the trigger opens it and an item sends its action; a checkbox item sends on change", async ({ a2ui }) => {
    await open(a2ui, "menu", [
      {
        id: "root",
        component: "Menu",
        trigger: "t",
        items: [
          { label: "Cut", action: ev("cut") },
          { label: "Copy", action: ev("copy") },
          { label: "Word wrap", type: "checkbox", checked: false, action: ev("wrap") },
        ],
      },
      { id: "t", component: "Button", child: "tl", action: ev("opened") },
      text("tl", "Edit"),
    ]);
    await a2ui.page.getByRole("button", { name: "Edit" }).click();
    await expectAction(a2ui, { name: "opened", surfaceId: "menu", sourceComponentId: "t", context: {} });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("menuitem", { name: "Copy" }).click();
    await sent(a2ui, "menu", "copy", "root");
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Edit" }).click();
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("menuitemcheckbox", { name: "Word wrap" }).click();
    await sent(a2ui, "menu", "wrap", "root");
  });

  test("RichTooltip: clicking the anchor opens it and its action button sends the action", async ({ a2ui }) => {
    await open(a2ui, "rt", [
      { id: "root", component: "RichTooltip", child: "b", subhead: "Backups", text: "Copies your files nightly.", actions: [{ label: "Learn more", action: ev("learn") }] },
      { id: "b", component: "Button", child: "bl", action: ev("info") },
      text("bl", "Info"),
    ]);
    await a2ui.page.getByRole("button", { name: "Info" }).click();
    await sent(a2ui, "rt", "info", "b");
    await a2ui.clearOutbound();
    const learn = a2ui.page.getByRole("button", { name: "Learn more" });
    await expect(learn).toBeVisible();
    await learn.click();
    await sent(a2ui, "rt", "learn", "root");
  });

  test("Tooltip: keyboard focus on its anchor shows the text and sends nothing", async ({ a2ui }) => {
    await open(a2ui, "tt", [
      { id: "root", component: "Tooltip", child: "b", text: "Saves your work" },
      { id: "b", component: "Button", child: "bl", action: ev("save") },
      text("bl", "Save"),
    ]);
    await a2ui.page.keyboard.press("Tab");
    await expect(a2ui.page.getByRole("button", { name: "Save" })).toBeFocused();
    const tip = a2ui.page.locator("m3e-tooltip .base:popover-open");
    await expect(tip).toBeVisible();
    await expect(a2ui.page.locator("m3e-tooltip")).toHaveText("Saves your work");
    expect(await a2ui.outbound()).toEqual([]);
  });

  test("SwipeReveal: a revealed action button sends its action", async ({ a2ui }) => {
    await open(a2ui, "swipe", [
      { id: "root", component: "SwipeReveal", child: "t", trailingActions: [{ label: "Archive", icon: "archive", action: ev("archive") }] },
      text("t", "Swipe this row"),
    ]);
    await a2ui.page.locator("m3e-swipe-reveal m3e-button", { hasText: "Archive" }).dispatchEvent("click");
    await sent(a2ui, "swipe", "archive", "root");
  });

  test("ListItem and ActionList: a row sends its action", async ({ a2ui }) => {
    await open(a2ui, "rows", [
      { id: "root", component: "Column", children: ["li", "al"] },
      { id: "li", component: "ListItem", headline: "Team standup", supportingText: "Room 4B", action: ev("open_event", { e: 1 }) },
      { id: "al", component: "ActionList", items: [{ headline: "Reply", action: ev("reply") }, { headline: "Forward", action: ev("forward") }] },
    ]);
    await a2ui.page.locator("m3e-list-action", { hasText: "Team standup" }).click();
    await sent(a2ui, "rows", "open_event", "li", { e: 1 });
    await a2ui.clearOutbound();
    await a2ui.page.locator("m3e-list-action", { hasText: "Forward" }).click();
    await sent(a2ui, "rows", "forward", "al");
  });

  test("Breadcrumb: an ancestor sends its action; the current item sends nothing", async ({ a2ui }) => {
    await open(a2ui, "bc", [
      { id: "root", component: "Breadcrumb", items: [{ label: "Home", action: ev("go_home") }, { label: "Library", action: ev("go_lib") }, { label: "Jazz" }] },
    ]);
    await a2ui.page.getByText("Library", { exact: true }).click();
    await sent(a2ui, "bc", "go_lib", "root");
    await a2ui.clearOutbound();
    await a2ui.page.getByText("Jazz", { exact: true }).click();
    expect(await a2ui.outbound()).toEqual([]);
  });

  test("Toolbar and AppBar: their buttons send their actions", async ({ a2ui }) => {
    await open(a2ui, "bars", [
      { id: "root", component: "Column", children: ["tb", "ab"] },
      { id: "tb", component: "Toolbar", children: ["bold"] },
      { id: "bold", component: "IconButton", label: "Bold", icon: "format_bold", action: ev("bold") },
      { id: "ab", component: "AppBar", title: "Inbox", leading: "back" },
      { id: "back", component: "IconButton", label: "Back", icon: "arrow_back", action: ev("back") },
    ]);
    await a2ui.page.getByRole("button", { name: "Back" }).click();
    await sent(a2ui, "bars", "back", "back");
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Bold" }).click();
    await sent(a2ui, "bars", "bold", "bold");
  });

  test("Snackbar: pressing its action sends it and closes it", async ({ a2ui }) => {
    await open(a2ui, "snack", [{ id: "root", component: "Snackbar", open: { "@path": "/open" }, message: "Message archived", actionLabel: "Undo", action: ev("undo") }], { open: true });
    await a2ui.page.getByRole("button", { name: "Undo" }).click();
    await sent(a2ui, "snack", "undo", "root");
    await expect.poll(() => a2ui.dataModel("snack")).toEqual({ open: false });
  });

  test("Paginator: next page writes pageIndex and sends the action", async ({ a2ui }) => {
    await open(a2ui, "pg", [{ id: "root", component: "Paginator", length: 95, pageSize: 10, pageIndex: { "@path": "/page" }, action: ev("page", { page: { "@path": "/page" } }) }], { page: 0 });
    await a2ui.page.getByRole("button", { name: "Next page" }).click();
    await expect.poll(() => a2ui.dataModel("pg")).toEqual({ page: 1 });
    await sent(a2ui, "pg", "page", "root", { page: 1 });
  });
});

test.describe("m3e navigation and containers", () => {
  for (const [component, item, name] of [
    ["NavBar", "m3e-nav-item", "Search"],
    ["NavRail", "m3e-nav-item", "Search"],
    ["NavMenu", "m3e-nav-menu-item", "Search"],
  ] as const) {
    test(`${component}: choosing a destination writes its value`, async ({ a2ui }) => {
      await open(a2ui, "nav", [{ id: "root", component, items: nav, value: { "@path": "/dest" } }], { dest: "home" });
      await a2ui.page.locator(item, { hasText: name }).click();
      await expect.poll(() => a2ui.dataModel("nav")).toEqual({ dest: "search" });
    });
  }

  test("Stepper: choosing a step header writes the step index", async ({ a2ui }) => {
    await open(a2ui, "st", [
      { id: "root", component: "Stepper", value: { "@path": "/step" }, steps: [{ label: "Account", child: "a" }, { label: "Review", child: "b" }] },
      text("a", "Account step"),
      text("b", "Review step"),
    ], { step: 0 });
    await expect(a2ui.page.getByText("Account step", { exact: true })).toBeVisible();
    // The icon and label sit at the end of the header cell; its middle is the divider line.
    await a2ui.page.locator("m3e-step", { hasText: "Review" }).click({ position: { x: 600, y: 24 } });
    await expect.poll(() => a2ui.dataModel("st")).toEqual({ step: 1 });
    await expect(a2ui.page.getByText("Review step", { exact: true })).toBeVisible();
  });

  test("SplitPane: the arrow keys on the handle move the divider", async ({ a2ui }) => {
    await open(a2ui, "sp", [{ id: "root", component: "SplitPane", label: "Resize panes", value: { "@path": "/split" }, step: 10, start: "a", end: "b" }, text("a", "Start pane"), text("b", "End pane")], { split: 50 });
    const handle = a2ui.page.getByRole("separator").first();
    await handle.focus();
    await handle.press("ArrowRight");
    await expect.poll(() => a2ui.dataModel("sp")).toEqual({ split: 60 });
  });

  test("ExpandableListItem: a click on the row writes `open`", async ({ a2ui }) => {
    await open(a2ui, "eli", [{ id: "root", component: "ExpandableListItem", headline: "Advanced", open: { "@path": "/open" }, children: ["t"] }, text("t", "Nested content")], { open: false });
    const row = a2ui.page.getByText("Advanced");
    await row.click();
    await expect.poll(() => a2ui.dataModel("eli")).toEqual({ open: true });
    await row.click();
    await expect.poll(() => a2ui.dataModel("eli")).toEqual({ open: false });
  });

  test("Accordion: a header click expands its panel", async ({ a2ui }) => {
    await open(a2ui, "acc", [
      { id: "root", component: "Accordion", items: [{ title: "First section", child: "a" }, { title: "Second section", child: "b" }] },
      text("a", "First body"),
      text("b", "Second body"),
    ]);
    await expect(a2ui.page.getByText("Second body", { exact: true })).toBeHidden();
    await a2ui.page.getByText("Second section", { exact: true }).click();
    await expect(a2ui.page.getByText("Second body", { exact: true })).toBeVisible();
  });

  test("BottomSheet: its trigger opens the sheet", async ({ a2ui }) => {
    await open(a2ui, "bs", [
      { id: "root", component: "BottomSheet", trigger: "open", content: "body" },
      { id: "open", component: "Button", child: "ol", action: ev("opened") },
      text("ol", "Open sheet"),
      text("body", "Sheet content"),
    ]);
    await a2ui.page.getByRole("button", { name: "Open sheet" }).click();
    await expect(a2ui.page.getByText("Sheet content", { exact: true })).toBeVisible();
    await sent(a2ui, "bs", "opened", "open");
  });

  test("Drawer: dismissing an overlay drawer writes `startOpen`", async ({ a2ui }) => {
    await open(a2ui, "dr", [
      { id: "root", component: "Drawer", startOpen: { "@path": "/open" }, startMode: "over", startDrawer: "side", child: "main" },
      text("side", "Drawer menu"),
      text("main", "Main content"),
    ], { open: true });
    await expect(a2ui.page.getByText("Drawer menu", { exact: true })).toBeVisible();
    await a2ui.page.locator("m3e-drawer-container .scrim").click({ position: { x: 900, y: 5 } });
    await expect.poll(() => a2ui.dataModel("dr")).toEqual({ open: false });
  });

  test("Collapsible: an agent-driven open state is reflected", async ({ a2ui }) => {
    await open(a2ui, "col", [{ id: "root", component: "Collapsible", open: { "@path": "/open" }, child: "t" }, text("t", "Collapsible body")], { open: false });
    await expect(a2ui.page.getByText("Collapsible body", { exact: true })).toBeHidden();
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "col", path: "/open", value: true } }]);
    await expect(a2ui.page.getByText("Collapsible body", { exact: true })).toBeVisible();
  });
});
