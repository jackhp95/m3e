/** The full M3E catalog: every component the catalog document declares renders its element without errors. */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "./fixtures";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const doc = JSON.parse(readFileSync(join(root, "catalog.json"), "utf8")) as { catalogId: string; components: Record<string, { allOf?: unknown[] }> };
const tagFor = (name: string) => `m3e-a2ui-${name.replace(/[A-Z]/g, (c, i: number) => (i ? "-" : "") + c.toLowerCase())}`;
const BASIC_NAMES = new Set([
  "Text", "Image", "Icon", "Video", "AudioPlayer", "Row", "Column", "List", "Card", "Tabs", "Modal", "Divider", "Button", "TextField", "CheckBox", "ChoicePicker", "Slider", "DateTimeInput",
]);

const opts = [{ label: "One", value: "1" }, { label: "Two", value: "2" }];
const nav = [{ label: "Home", icon: "home", value: "home" }, { label: "Search", icon: "search", value: "search" }];
const act = { event: { name: "go" } };
const leaf = (id: string) => ({ id, component: "Text", text: id });

/** A minimal, valid instance of every new component. */
const SAMPLES: Record<string, Record<string, unknown>> = {
  Switch: { label: "S", value: false },
  Select: { label: "S", value: "1", options: opts },
  Combobox: { label: "S", value: "1", options: opts },
  NumberField: { label: "S", value: 3 },
  RadioGroup: { label: "S", value: "1", options: opts },
  SegmentedButtons: { label: "S", value: ["1"], options: opts },
  FilterChips: { label: "S", value: ["1"], options: opts },
  InputChips: { label: "S", value: ["a"] },
  SearchBar: { label: "S", value: "q" },
  SearchView: { label: "S", value: "q", children: ["t1"] },
  Seekbar: { label: "S", value: 2 },
  Calendar: { value: "2026-12-15" },
  FormField: { label: "S", child: "t1" },
  IconButton: { label: "S", icon: "home", action: act },
  Fab: { label: "S", icon: "add", action: act },
  FabMenu: { label: "S", icon: "add", items: [{ label: "A", icon: "home", action: act }] },
  ButtonGroup: { children: ["t1"] },
  SplitButton: { label: "S", action: act, items: [{ label: "A", action: act }] },
  Chip: { label: "S", action: act },
  SuggestionChip: { label: "S", action: act },
  ChipSet: { children: ["t1"] },
  Menu: { trigger: "t1", items: [{ label: "A", action: act }] },
  Tooltip: { child: "t1", text: "tip" },
  RichTooltip: { child: "t1", text: "tip" },
  Badge: { text: "3" },
  Callout: { text: "hi" },
  Skeleton: {},
  LoadingIndicator: { label: "L" },
  Progress: { label: "P", value: 0.4 },
  Shape: { child: "t1" },
  ThemeIcon: { color: "#6750a4" },
  TextHighlight: { text: "hello", term: "ell" },
  TextOverflow: { child: "t1" },
  SlideShow: { children: ["t1"] },
  SlideGroup: { children: ["t1"] },
  Collapsible: { child: "t1", open: true },
  Accordion: { items: [{ title: "T", child: "t1" }] },
  Stepper: { steps: [{ label: "A", child: "t1" }, { label: "B", child: "t1" }] },
  Toolbar: { children: ["t1"] },
  AppBar: { title: "T" },
  SplitPane: { start: "t1", end: "t1" },
  Drawer: { child: "t1" },
  ContentPane: { child: "t1" },
  Carousel: { children: ["t1"] },
  CarouselGrid: { children: ["t1"] },
  SwipeReveal: { child: "t1" },
  BottomSheet: { trigger: "t1", content: "t1" },
  Snackbar: { message: "m", open: false },
  NavBar: { items: nav, value: "home" },
  NavRail: { items: nav, value: "home" },
  NavMenu: { items: nav, value: "home" },
  Breadcrumb: { items: [{ label: "A", action: act }, { label: "B" }] },
  Toc: { items: [{ label: "A", href: "#a" }] },
  Tree: { items: [{ label: "A", value: "a" }, { label: "B", value: "b", depth: 1 }], value: [] },
  ListItem: { headline: "H" },
  ActionList: { items: [{ headline: "H", action: act }] },
  SelectionList: { options: opts, value: [] },
  ExpandableListItem: { headline: "H", children: ["t1"] },
  Paginator: { length: 50, pageIndex: 0 },
};

const added = Object.keys(doc.components).filter((n) => !BASIC_NAMES.has(n));

test("the document has a sample for every new component", () => {
  expect(Object.keys(SAMPLES).sort()).toEqual([...added].sort());
});

for (const name of added) {
  test(`${name} renders <${tagFor(name)}> without errors`, async ({ a2ui }) => {
    await a2ui.process([
      {
        version: "1.0",
        createSurface: {
          surfaceId: "s",
          catalogId: doc.catalogId,
          components: [{ id: "root", component: name, ...SAMPLES[name] }, leaf("t1")],
          dataModel: {},
        },
      },
    ]);
    await a2ui.settled();
    expect(await a2ui.renderedTags()).toContain(tagFor(name));
    expect(a2ui.errors).toEqual([]);
    expect(a2ui.warnings.filter((w) => /catalog|component/i.test(w))).toEqual([]);
  });
}
