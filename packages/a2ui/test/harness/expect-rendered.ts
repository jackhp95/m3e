/**
 * Catalog-agnostic "did it actually render?" assertions for A2UI examples (Gate A).
 *
 * Everything expected is *derived from the example's own messages*, never hand-written per example:
 *
 * 1. {@link deriveExpectations} replays the messages (components by id, the data model after every
 *    `createSurface`/`updateDataModel`) and walks the component tree from `root`, expanding child
 *    templates over their data-model arrays. A catalog's {@link Rules} say which props of a component
 *    type become a visible string (`text`), an accessible label (`label`), an image alt (`alt`), a
 *    media URL (`src`) or a field value (`value`). `@path` bindings are resolved against the model;
 *    `@call` expressions are *not* evaluated (that would re-implement web_core), so they are skipped.
 * 2. {@link expectRendered} reveals everything hidden (selects each tab, opens each modal), takes a
 *    DOM snapshot after each step, and asserts every expected string is in the union of snapshots
 *    and that no catalog component host rendered empty.
 *
 * To reuse for another catalog: pass `rules` for its component types (and `hostSelector` if its
 * hosts are not `m3e-a2ui-*`); the default rules cover the Basic catalog.
 */
import { expect, type Locator } from "@playwright/test";

import type { A2ui, A2uiMessage } from "../e2e/fixtures";

export type Json = unknown;

export interface Component {
  readonly id: string;
  readonly component: string;
  readonly [prop: string]: Json;
}

/**
 * Where in the DOM an expected string must show up. `member` is `name=value` for a property of an
 * m3e element (see MEMBERS), for props that render as state rather than text (a progress value, a
 * highlight term, a paginator's length, a skeleton's size).
 */
export type Kind = "text" | "label" | "alt" | "src" | "value" | "member";

export interface Expectation {
  readonly kind: Kind;
  readonly text: string;
  /** `Type#id` of the component the string came from, for failure messages. */
  readonly source: string;
}

/** Resolves a literal or `{"@path"}` value (relative to the template scope) to a string, else `undefined`. */
export interface Resolve {
  (value: Json): string | undefined;
  /** The value itself (arrays and numbers included) after `@path` resolution. */
  raw(value: Json): Json;
}
export type Rules = Readonly<Record<string, (component: Component, resolve: Resolve) => readonly Expectation[]>>;

const isRecord = (v: Json): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);

// ---------------------------------------------------------------- data model

const segments = (path: string): string[] => path.split("/").filter((s) => s !== "");

const lookup = (data: Json, path: string): Json =>
  segments(path).reduce<Json>((node, key) => (Array.isArray(node) ? node[Number(key)] : isRecord(node) ? node[key] : undefined), data);

const assign = (data: Json, path: string, value: Json): Json => {
  const [head, ...rest] = segments(path);
  if (head === undefined) return value;
  const container: Json = Array.isArray(data) ? [...data] : isRecord(data) ? { ...data } : /^\d+$/.test(head) ? [] : {};
  const key = Array.isArray(container) ? Number(head) : head;
  const child = Array.isArray(container) ? container[key as number] : (container as Record<string, Json>)[key as string];
  const next = rest.length === 0 ? value : assign(child, `/${rest.join("/")}`, value);
  if (Array.isArray(container)) container[key as number] = next;
  else (container as Record<string, Json>)[key as string] = next;
  return container;
};

interface Replayed {
  readonly components: ReadonlyMap<string, Component>;
  readonly data: Json;
}

const replay = (messages: readonly A2uiMessage[]): Replayed => {
  const components = new Map<string, Component>();
  let data: Json = {};
  for (const message of messages) {
    const create = message.createSurface as { components?: Component[]; dataModel?: Json } | undefined;
    const update = message.updateComponents as { components?: Component[] } | undefined;
    const model = message.updateDataModel as { path?: string; value?: Json } | undefined;
    for (const c of [...(create?.components ?? []), ...(update?.components ?? [])]) components.set(c.id, c);
    if (create?.dataModel !== undefined) data = create.dataModel;
    if (model) data = assign(data, model.path ?? "/", model.value);
  }
  return { components, data };
};

// ---------------------------------------------------------------- Markdown

/** What a reader sees of Markdown source: one entry per non-empty line, syntax removed. */
export const markdownLines = (source: string): string[] =>
  source
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, "")
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__|~~|[*_`])/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((line) => line !== "" && !/^[-*_]{3,}$/.test(line));

// ---------------------------------------------------------------- Basic catalog rules

const text = (source: string, value: string | undefined): readonly Expectation[] =>
  value ? [{ kind: "text", text: value, source }] : [];
const of = (kind: Kind, source: string, value: string | undefined): readonly Expectation[] =>
  value ? [{ kind, text: value, source }] : [];
const tag = (c: Component) => `${c.component}#${c.id}`;

/** A visible label: the agent's `label` prop. */
const labelled = (c: Component, r: Resolve) => of("label", tag(c), r(c.label));

export const basicRules: Rules = {
  Text: (c, r) => markdownLines(r(c.text) ?? "").flatMap((line) => text(tag(c), line)),
  Image: (c, r) => {
    const accessibility = isRecord(c.accessibility) ? r(c.accessibility.label) : undefined;
    return [...of("alt", tag(c), accessibility ?? r(c.description)), ...(isHttp(r(c.url)) ? of("src", tag(c), r(c.url)) : [])];
  },
  Video: (c, r) => (isHttp(r(c.url)) ? of("src", tag(c), r(c.url)) : []),
  AudioPlayer: (c, r) => [...text(tag(c), r(c.description)), ...(isHttp(r(c.url)) ? of("src", tag(c), r(c.url)) : [])],
  Tabs: (c, r) => (Array.isArray(c.tabs) ? c.tabs.flatMap((t) => text(tag(c), r(isRecord(t) ? t.title : undefined))) : []),
  TextField: (c, r) => [...labelled(c, r), ...of("value", tag(c), r(c.value))],
  CheckBox: labelled,
  Slider: (c, r) => [...labelled(c, r), ...text(tag(c), r(c.value))],
  DateTimeInput: labelled,
  ChoicePicker: (c, r) => [
    ...labelled(c, r),
    ...(Array.isArray(c.options) ? c.options.flatMap((o) => text(tag(c), r(isRecord(o) ? o.label : undefined))) : []),
  ],
};

// ---------------------------------------------------------------- m3e catalog rules

/** `kind` strings from the entries of an array prop (`items`, `options`, `steps`, ...), one per named field. */
const entries = (c: Component, r: Resolve, key: string, kind: Kind, ...fields: string[]): readonly Expectation[] =>
  Array.isArray(c[key])
    ? (c[key] as Json[]).flatMap((entry) => (isRecord(entry) ? fields.flatMap((f) => of(kind, tag(c), r(entry[f]))) : []))
    : [];
const props = (c: Component, r: Resolve, kind: Kind, ...names: string[]): readonly Expectation[] =>
  names.flatMap((n) => of(kind, tag(c), r(c[n])));
const combine =
  (...parts: Array<(c: Component, r: Resolve) => readonly Expectation[]>) =>
  (c: Component, r: Resolve) =>
    parts.flatMap((part) => part(c, r));
const label = (c: Component, r: Resolve) => props(c, r, "label", "label");
/** `member` expectations `name=value` for the given numeric/string props, when present. */
const members = (c: Component, r: Resolve, ...names: string[]): readonly Expectation[] =>
  names.flatMap((n) => {
    const v = r.raw(c[n]);
    return typeof v === "number" || (typeof v === "string" && v !== "") ? [{ kind: "member" as const, text: `${n}=${v}`, source: tag(c) }] : [];
  });
const optionLabels = (c: Component, r: Resolve) => entries(c, r, "options", "text", "label");

/** The strings each m3e-catalog component (beyond the Basic ones) must show, derived from its props. */
export const m3eExtraRules: Rules = {
  Switch: label,
  Select: combine(label, optionLabels),
  Combobox: combine(label, optionLabels),
  NumberField: combine(label, (c, r) => props(c, r, "value", "value")),
  RadioGroup: combine(label, optionLabels),
  SegmentedButtons: combine(label, optionLabels),
  FilterChips: combine(label, optionLabels),
  InputChips: combine(label, (c, r) => {
    const chips = r.raw(c.value);
    return Array.isArray(chips) ? chips.flatMap((v) => text(tag(c), String(v))) : [];
  }),
  SearchBar: combine(label, (c, r) => props(c, r, "value", "value")),
  SearchView: label,
  Seekbar: label,
  FormField: combine(label, (c, r) => props(c, r, "text", "hint", "error")),
  IconButton: label,
  Fab: label,
  FabMenu: combine(label, (c, r) => entries(c, r, "items", "text", "label")),
  SplitButton: combine(label, (c, r) => entries(c, r, "items", "text", "label")),
  Chip: (c, r) => props(c, r, "text", "label"),
  SuggestionChip: (c, r) => props(c, r, "text", "label"),
  Menu: (c, r) => entries(c, r, "items", "text", "label"),
  Tooltip: (c, r) => props(c, r, "text", "text"),
  RichTooltip: combine((c, r) => props(c, r, "text", "text", "subhead"), (c, r) => entries(c, r, "actions", "text", "label")),
  SwipeReveal: (c, r) => [...entries(c, r, "leadingActions", "label", "label"), ...entries(c, r, "trailingActions", "label", "label")],
  Badge: (c, r) => props(c, r, "text", "text"),
  Callout: (c, r) => props(c, r, "text", "label", "text"),
  LoadingIndicator: label,
  Progress: combine(label, (c, r) => members(c, r, "value", "max")),
  TextHighlight: combine((c, r) => props(c, r, "text", "text"), (c, r) => members(c, r, "term")),
  Skeleton: (c, r) => [
    ...members(c, r, "width").map((e) => ({ ...e, text: `style.${e.text}` })),
    ...members(c, r, "height").map((e) => ({ ...e, text: `style.${e.text}` })),
  ],
  Paginator: (c, r) => members(c, r, "length", "pageIndex", "pageSize"),
  SlideShow: (c, r) => members(c, r, "selectedIndex"),
  Accordion: (c, r) => entries(c, r, "items", "text", "title"),
  Stepper: (c, r) => entries(c, r, "steps", "text", "label", "hint"),
  Breadcrumb: (c, r) => entries(c, r, "items", "text", "label"),
  Toc: combine((c, r) => props(c, r, "text", "title"), (c, r) => entries(c, r, "items", "text", "label")),
  Tree: (c, r) => entries(c, r, "items", "text", "label"),
  NavBar: (c, r) => entries(c, r, "items", "text", "label"),
  NavRail: (c, r) => entries(c, r, "items", "text", "label"),
  NavMenu: (c, r) => entries(c, r, "items", "text", "label"),
  Snackbar: (c, r) => [...props(c, r, "text", "message"), ...props(c, r, "value", "actionLabel")],
  AppBar: (c, r) => props(c, r, "text", "title", "subtitle"),
  SplitPane: label,
  ListItem: (c, r) => props(c, r, "text", "headline", "overline", "supportingText", "trailingText"),
  ActionList: (c, r) => entries(c, r, "items", "text", "headline", "overline", "supportingText"),
  SelectionList: (c, r) => entries(c, r, "options", "text", "label", "supportingText"),
  ExpandableListItem: (c, r) => props(c, r, "text", "headline", "supportingText"),
};

export const m3eRules: Rules = { ...basicRules, ...m3eExtraRules };

const isHttp = (url: string | undefined): url is string => url !== undefined && /^https?:\/\//i.test(url);

// ---------------------------------------------------------------- derivation

/** Props that hold child references, in every catalog we know: single ids and lists or templates. */
const childRefs = (c: Component): Array<string | { componentId: string; path: string }> => {
  const out: Array<string | { componentId: string; path: string }> = [];
  const push = (ref: Json) => {
    if (typeof ref === "string") out.push(ref);
    else if (isRecord(ref) && typeof ref.componentId === "string") out.push({ componentId: ref.componentId, path: String(ref.path ?? "") });
  };
  for (const key of ["child", "trigger", "content", "start", "end", "startDrawer", "endDrawer", "leading"]) push(c[key]);
  for (const key of ["children", "trailing"]) {
    if (Array.isArray(c[key])) (c[key] as Json[]).forEach(push);
    else push(c[key]);
  }
  for (const key of ["tabs", "items", "steps"]) if (Array.isArray(c[key])) (c[key] as Json[]).forEach((t) => isRecord(t) && push(t.child));
  return out;
};

/** Every string the example's final component tree is expected to render, tabs and modal content included. */
export const deriveExpectations = (messages: readonly A2uiMessage[], rules: Rules = basicRules): Expectation[] => {
  const { components, data } = replay(messages);
  const absolute = (path: string, scope: string) => (path.startsWith("/") ? path : `${scope.replace(/\/$/, "")}/${path}`);
  const resolver = (scope: string): Resolve => {
    const raw = (value: Json): Json =>
      isRecord(value) && typeof value["@path"] === "string" ? lookup(data, absolute(value["@path"], scope)) : value;
    return Object.assign(
      (value: Json) => {
        const resolved = raw(value);
        return typeof resolved === "string" ? resolved : typeof resolved === "number" || typeof resolved === "boolean" ? String(resolved) : undefined;
      },
      { raw },
    );
  };

  const out: Expectation[] = [];
  const seen = new Set<string>();
  const visit = (id: string, scope: string): void => {
    const c = components.get(id);
    const key = `${id}@${scope}`;
    if (!c || seen.has(key)) return;
    seen.add(key);
    out.push(...(rules[c.component]?.(c, resolver(scope)) ?? []));
    for (const ref of childRefs(c)) {
      if (typeof ref === "string") visit(ref, scope);
      else {
        const base = absolute(ref.path, scope);
        const list = lookup(data, base);
        const keys = Array.isArray(list) ? list.map((_, i) => String(i)) : isRecord(list) ? Object.keys(list) : [];
        for (const k of keys) visit(ref.componentId, `${base}/${k}`);
      }
    }
  };
  visit("root", "/");
  return out;
};

// ---------------------------------------------------------------- DOM side

interface Snapshot {
  text: string;
  labels: string[];
  alts: string[];
  srcs: string[];
  values: string[];
  /** `name=value` for every MEMBERS property of every m3e element. */
  members: string[];
  /** Hosts that rendered nothing, as `<tag>`. */
  empty: string[];
}

const snapshot = (a2ui: A2ui, hostSelector: string): Promise<Snapshot> =>
  a2ui.page.evaluate((selector) => {
    const root = document.querySelector("#host") ?? document.body;
    const all = Array.from(root.querySelectorAll("*"));
    const norm = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
    const mediaWithSrc = (el: Element) => /^(IMG|VIDEO|AUDIO)$/.test(el.tagName) && !!el.getAttribute("src");
    const hasContent = (host: Element) =>
      norm(host.textContent) !== "" ||
      Array.from(host.querySelectorAll("*")).some((d) => d.tagName.startsWith("M3E-") || d.tagName === "SVG" || mediaWithSrc(d));
    return {
      text: norm(root.textContent),
      labels: all.flatMap((el) => [el.getAttribute("label"), el.getAttribute("aria-label")]).filter((v): v is string => !!v).map(norm),
      alts: all.filter((el) => el.tagName === "IMG").map((el) => norm(el.getAttribute("alt"))),
      srcs: all.filter((el) => /^(IMG|VIDEO|AUDIO)$/.test(el.tagName)).map((el) => (el as HTMLImageElement).src),
      values: all
        .filter((el) => /^M3E-(TEXT-FIELD|TEXTAREA|NUMBER-FIELD)$/.test(el.tagName) || (el.tagName === "INPUT" && el.getAttribute("role") === "searchbox"))
        .map((el) => String((el as unknown as { value: unknown }).value ?? ""))
        // A snackbar draws its action button in its shadow root; its `action` property is the label.
        .concat(all.filter((el) => el.tagName === "M3E-SNACKBAR").map((el) => String((el as unknown as { action: unknown }).action ?? ""))),
      members: all
        .filter((el) => el.tagName.startsWith("M3E-"))
        .flatMap((el) => {
          const m = el as unknown as Record<string, unknown> & HTMLElement;
          const own = ["value", "max", "term", "length", "pageIndex", "pageSize", "selectedIndex"]
            .filter((n) => n in m && (typeof m[n] === "number" || typeof m[n] === "string"))
            .map((n) => `${n}=${String(m[n])}`);
          const style = ["width", "height"].filter((n) => m.style?.[n as "width"]).map((n) => `style.${n}=${m.style[n as "width"]}`);
          return [...own, ...style];
        }),
      empty: Array.from(root.querySelectorAll(selector)).filter((h) => !hasContent(h)).map((h) => h.tagName.toLowerCase()),
    };
  }, hostSelector);

const REVEALED = "data-revealed";

/** Marks the first unvisited host `current` (so the locator keeps pointing at it) and returns that locator. */
const claim = async (a2ui: A2ui, tag: string) => {
  const unvisited = a2ui.page.locator(`${tag}:not([${REVEALED}])`).first();
  if ((await unvisited.count()) === 0) return undefined;
  await unvisited.evaluate((el, attr) => el.setAttribute(attr, "current"), REVEALED);
  return a2ui.page.locator(`${tag}[${REVEALED}="current"]`);
};

const release = (host: Locator) => host.evaluate((el, attr) => el.setAttribute(attr, "done"), REVEALED);

/** Selects every tab of every Tabs host and opens every Modal, one at a time; calls `visit` in each state. */
export const revealAll = async (a2ui: A2ui, visit: () => Promise<void>): Promise<void> => {
  const { page } = a2ui;
  await visit();
  for (let round = 0; round < 50; round++) {
    const tabHost = await claim(a2ui, "m3e-a2ui-tabs");
    if (tabHost) {
      const tabs = tabHost.locator("m3e-tab");
      for (let i = 0, n = await tabs.count(); i < n; i++) {
        await tabs.nth(i).click();
        await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
        await a2ui.settled();
        await visit();
      }
      await release(tabHost);
      continue;
    }
    const modalHost = await claim(a2ui, "m3e-a2ui-modal");
    if (!modalHost) return;
    await modalHost.locator(".trigger > *").first().click();
    await a2ui.settled();
    await visit();
    await page.keyboard.press("Escape");
    await expect.poll(() => modalHost.locator("m3e-dialog").evaluate((d) => (d as unknown as { open: boolean }).open)).toBe(false);
    await release(modalHost);
  }
  throw new Error("expectRendered: more than 50 tab/modal hosts to reveal");
};

export interface ExpectRenderedOptions {
  readonly rules?: Rules;
  /** CSS selector of the catalog's component hosts (each must render something). */
  readonly hostSelector?: string;
}

/**
 * Asserts the example in `messages` (already processed and settled) rendered what it describes.
 * Fails listing every missing string and every empty component host.
 */
export const expectRendered = async (a2ui: A2ui, messages: readonly A2uiMessage[], options: ExpectRenderedOptions = {}): Promise<void> => {
  const hostSelector = options.hostSelector ?? "[class~='m3e-a2ui']";
  const expectations = deriveExpectations(messages, options.rules);
  const seen: Snapshot[] = [];
  const empty = new Set<string>();
  await revealAll(a2ui, async () => {
    const s = await snapshot(a2ui, hostSelector);
    seen.push(s);
    s.empty.forEach((h) => empty.add(h));
  });

  const pool = (pick: (s: Snapshot) => string[]) => seen.flatMap(pick);
  const texts = seen.map((s) => s.text);
  const has: Record<Kind, (needle: string) => boolean> = {
    text: (n) => texts.some((t) => t.includes(n)),
    label: (n) => pool((s) => s.labels).includes(n) || texts.some((t) => t.includes(n)),
    alt: (n) => pool((s) => s.alts).includes(n),
    src: (n) => pool((s) => s.srcs).includes(new URL(n).href),
    value: (n) => pool((s) => s.values).includes(n),
    member: (n) => pool((s) => s.members).includes(n),
  };
  const normalised = (e: Expectation): string => e.text.replace(/\s+/g, " ").trim();
  const missing = expectations.filter((e) => !has[e.kind](normalised(e))).map((e) => `${e.source} ${e.kind} ${JSON.stringify(e.text)}`);

  expect(missing, "expected strings missing from the rendered output").toEqual([]);
  expect([...empty], "component hosts that rendered nothing").toEqual([]);
};
