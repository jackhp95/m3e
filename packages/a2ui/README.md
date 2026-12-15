# @m3e/a2ui

Renders [A2UI](https://a2ui.org) v1.0 surfaces with real `<m3e-*>` Web Components. It is the A2UI **Basic catalog**, drawn with [`@m3e/web`](../web/README.md), published under the Basic catalog's own id, so agents that already target the Basic catalog work unchanged.

State, data binding, functions, validation and `@checks` all come from the official [`@a2ui/web_core`](https://www.npmjs.com/package/@a2ui/web_core); this package only draws the 18 components.

## Install

```sh
npm install @m3e/a2ui @m3e/web @a2ui/lit lit
```

`@m3e/web`, `lit` and `@a2ui/lit` are peer dependencies. `@a2ui/lit` supplies `<a2ui-surface>`, which the host app mounts and which registers itself when imported; this package never imports it, so it is a peer rather than a dependency (the app owns the one copy that registers the element). `@a2ui/web_core`, `@a2ui/markdown-it` and `zod` are pinned to exact versions.

## Use

```ts
import "@a2ui/lit"; // <a2ui-surface>
import "@m3e/web/theme";
import { MessageProcessor } from "@a2ui/web_core";
import { m3eBasicCatalog } from "@m3e/a2ui";

const processor = new MessageProcessor([m3eBasicCatalog], (action) => sendToAgent(action));

processor.onSurfaceCreated((surface) => {
  const el = document.createElement("a2ui-surface");
  el.surface = surface;
  document.querySelector("m3e-theme")!.append(el);
});

processor.processMessages(messagesFromAgent);
```

Put the surface under an `<m3e-theme>` so the Material tokens cascade. Components render into the light DOM, so the host page's theme and CSS custom properties apply directly.

Bundlers must handle CommonJS: `@a2ui/web_core` depends on `validate-color`, which is CJS (for Rollup, `@rollup/plugin-commonjs`; Vite and webpack handle it out of the box).

## The M3E catalog

`m3eCatalog` is the **exhaustive** catalog: one component per thing a user sees in `@m3e/web`, 77 in all. It has its own id and sits beside Basic; a surface can mix the two with `@catalogId`.

| | |
|---|---|
| `catalogId` | `https://jackhp95.github.io/m3e/a2ui/catalog.json` (protocol `1.0`) |
| Document | [`catalog.json`](./catalog.json), also published at [`docs/a2ui/catalog.json`](../../docs/a2ui/catalog.json) (byte-equal; `npm run lint` fails if either differs from a fresh generation) |
| Export | `m3eCatalog`, `m3eComponents`, `m3eExtraElements` from `@m3e/a2ui` |
| Elements | `m3e-a2ui-<kebab-name>` (`FabMenu` is `m3e-a2ui-fab-menu`), light DOM; the 18 Basic components keep their M1 elements |

```ts
import { MessageProcessor } from "@a2ui/web_core";
import { m3eBasicCatalog, m3eCatalog } from "@m3e/a2ui";

// Register both to let one surface use either; each surface names its default catalog in createSurface.
const processor = new MessageProcessor([m3eBasicCatalog, m3eCatalog], (action) => sendToAgent(action));
```

To mix catalogs, give the surface one default `catalogId` and mark the odd components out with `@catalogId`:

```json
{ "id": "news", "@catalogId": "https://jackhp95.github.io/m3e/a2ui/catalog.json", "component": "Switch", "label": "Newsletter", "value": { "@path": "/news" } }
```

The document, its schemas and its `instructions` are **generated** from the `@m3e/web` custom-elements manifest by `scripts/generate-catalog.mjs` (`npm run generate -w @m3e/a2ui`); the hand-written half (which attributes, which `@path`-bound props, actions, usage sentences) is `scripts/lib/catalog-spec.mjs`. The document validates against the vendored official `catalog_definition.json`. Behaviour (two-way binding, actions, `@checks`) is hand-written in `src/m3e/`.

**The 18 Basic components are included by identity.** The M3E catalog repeats Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card, Tabs, Modal, Divider, Button, TextField, CheckBox, ChoicePicker, Slider and DateTimeInput with their Basic names, properties and behaviour, so it is enough on its own and there are no name collisions. The same components exist under both ids; the Basic id keeps working unchanged.

### Coverage: all 154 `@m3e/web` tags

[`coverage.json`](./coverage.json) puts every tag of the manifest in exactly one place, and `scripts/check-coverage.mjs` (in `npm run lint`) fails on none, more than one, or an unknown name.

**72 tags are the primary element of a component, 60 are folded into a parent, 22 are excluded = 154.** 77 components: 72 backed by a primary tag, plus Video, AudioPlayer, Row, Column and ChoicePicker, which draw no single m3e element.

Folded into their parent (child-only elements, triggers, actions and toggles):

| Component | Folded tags |
|---|---|
| Tabs | `m3e-tab`, `m3e-tab-panel` |
| Modal | `m3e-dialog-action`, `m3e-dialog-trigger` |
| TextField | `m3e-textarea` |
| Slider | `m3e-slider-thumb` |
| DateTimeInput | `m3e-date-input`, `m3e-datepicker`, `m3e-datepicker-toggle`, `m3e-timepicker`, `m3e-timepicker-toggle`, `m3e-timepicker-input`, `m3e-timepicker-dial`, `m3e-timepicker-input-period-toggle` |
| Select | `m3e-select`, `m3e-option`, `m3e-optgroup` |
| Combobox | `m3e-autocomplete`, `m3e-option-panel` |
| FabMenu | `m3e-fab-menu-item`, `m3e-fab-menu-trigger` |
| Chip | `m3e-chip`, `m3e-filter-chip` |
| InputChips | `m3e-input-chip` |
| SegmentedButtons | `m3e-button-segment` |
| RadioGroup | `m3e-radio` |
| Progress | `m3e-circular-progress-indicator` |
| Accordion | `m3e-expansion-panel`, `m3e-expansion-header` |
| Stepper | `m3e-step`, `m3e-step-panel`, `m3e-stepper-next`, `m3e-stepper-previous`, `m3e-stepper-reset` |
| Breadcrumb | `m3e-breadcrumb-item`, `m3e-breadcrumb-item-button` |
| Toc | `m3e-toc-item` |
| Tree | `m3e-tree-item` |
| NavBar | `m3e-nav-item` |
| NavRail | `m3e-nav-rail-toggle` |
| NavMenu | `m3e-nav-menu-item`, `m3e-nav-menu-item-group` |
| Menu | `m3e-menu-item`, `m3e-menu-item-checkbox`, `m3e-menu-item-radio`, `m3e-menu-item-group`, `m3e-menu-gap`, `m3e-menu-trigger` |
| RichTooltip | `m3e-rich-tooltip-action` |
| BottomSheet | `m3e-bottom-sheet-action`, `m3e-bottom-sheet-trigger` |
| Drawer | `m3e-drawer-toggle` |
| Calendar | `m3e-month-view`, `m3e-year-view`, `m3e-multi-year-view` |
| ListItem | `m3e-list-item-button` |
| ActionList | `m3e-list-action` |
| SelectionList | `m3e-list-option` |
| Carousel | `m3e-carousel-item`, `m3e-carousel-item-action` |

Excluded (22), each with its reason in `coverage.json`:

| Tag | Why |
|---|---|
| `m3e-elevation`, `m3e-focus-ring`, `m3e-ripple`, `m3e-state-layer`, `m3e-selection-indicator`, `m3e-focus-trap` | Non-visual primitives that m3e elements draw or apply internally; A2UI has no such concept. |
| `m3e-pseudo-checkbox`, `m3e-pseudo-radio` | Presentation-only glyphs inside lists, menus and trees; not interactive controls. |
| `m3e-scroll-container` | Layout helper; Column and List already scroll. |
| `m3e-floating-panel` | Internal popup surface of menus, selects and comboboxes. |
| `m3e-autofill`, `m3e-textarea-autosize` | Helpers for native inputs; agents never author native inputs (TextField's `longText` autosizes already). |
| `m3e-tap-gesture`, `m3e-pan-gesture`, `m3e-swipe-gesture`, `m3e-long-press-gesture`, `m3e-repeat-gesture`, `m3e-rotate-gesture`, `m3e-scale-gesture`, `m3e-sequence-gesture` | Non-visual gesture recognisers; A2UI actions bind to components, not raw input (SwipeReveal covers the swipe). |
| `m3e-swipe-reveal-group` | Coordinator that closes sibling swipe-reveals; a host-page concern. |
| `m3e-theme` | The host page owns the theme, not the agent. |

### Language-Lit parity

Nine components keep the names, property names and types of [Language-Lit's Material 3 Expressive catalog](https://github.com/Language-Lit/material3-expressive-a2ui/tree/966ab29feb2a8f4dc9b72d7822f6138d3844515e) (MIT, vendored at `966ab29` under `test/fixtures/language-lit/`): `Switch`, `Select`, `IconButton`, `Chip`, `ListItem`, `Progress`, `Carousel`, `SegmentedButtons`, `Tooltip`. `test/unit/parity.test.mjs` checks every property exists with the same type, the same properties are required, and `Checkable` matches. The `$ref`s are relative (`common_types.json#/$defs/...`). The m3e-only properties, all optional, are:

| Component | Extra optional properties |
|---|---|
| Switch | `icons` |
| Select | `clearable`, `errorText`, `hintText`, `required` |
| IconButton | `selected`, `shape`, `size`, `toggle`, `variant`, `width` |
| Chip | `icon`, `variant` |
| ListItem | `leadingIcon`, `trailingText` |
| Progress | `bufferValue`, `variant` |
| Carousel | `variant` |
| SegmentedButtons | none |
| Tooltip | `hideDelay`, `position`, `showDelay` |

Dates and times are ISO 8601 strings in the user's local zone (with offset when a time is present), converted by the same module as `DateTimeInput`.

## What each component uses

[`mapping.json`](./mapping.json) lists, for every Basic component, the M3E elements, attributes, slots and events it uses. It is data rather than a TS module so the checker needs no build step and docs or tooling can read it. `npm run lint` runs `scripts/check-mapping.mjs`, which fails when anything mapped is absent from the `@m3e/web` custom-elements manifest, so an upstream rename breaks lint here, not production.

| A2UI component | M3E elements |
| --- | --- |
| Text | `m3e-heading` (Markdown headings) |
| Image | `m3e-avatar` (avatar variant), `<img>` |
| Icon | `m3e-icon` (Material Symbols), inline SVG for `svgPath` |
| Video, AudioPlayer | native `<video>` / `<audio>` |
| Row, Column | scoped flex CSS using M3E tokens |
| List | `m3e-list`, `m3e-list-item` |
| Card | `m3e-card` |
| Tabs | `m3e-tabs`, `m3e-tab`, `m3e-tab-panel` |
| Modal | `m3e-dialog` |
| Divider | `m3e-divider` |
| Button | `m3e-button` |
| TextField | `m3e-text-field`, `m3e-textarea`, `m3e-number-field` |
| CheckBox | `m3e-checkbox` |
| ChoicePicker | `m3e-radio-group` + `m3e-radio`, `m3e-checkbox`, `m3e-filter-chip-set` + `m3e-filter-chip`, `m3e-combobox` + `m3e-option` |
| Slider | `m3e-slider`, `m3e-slider-thumb` |
| DateTimeInput | `m3e-date-field` |

No stock `a2ui-basic-*` element is used, so no `--a2ui-*` → `--md-sys-*` bridge stylesheet is needed.

## Behaviour notes

- **DateTimeInput** works in the user's local time zone. Values are written as ISO 8601 with the local offset (`2026-12-15T09:30:00-07:00`); date-only is `YYYY-MM-DD`, time-only is `HH:mm`. Incoming values are parsed with or without an offset. See `src/internal/datetime.ts` (unit-tested across both DST transitions).
- **`@checks`** errors are shown only after the user first touches a control; the control is still disabled/invalid in the data model from the start.
- **Modal**: the trigger's click bubbles, so a trigger `Button` with its own `action` still fires it while also opening the dialog. Content is mounted only while the dialog is open.
- **Text** is rendered through web_core's `markdown()` directive with `@a2ui/markdown-it`; Markdown headings become `m3e-heading`.
- **Media** URLs go through web_core's `sanitizeMediaUrl`. `openUrl` runs only under a real user activation (web_core enforces `requiresUserActivation`).
- **Icon** names are mapped from A2UI's camelCase to Material Symbols ligatures. The Material Symbols font is optional: without it the ligature text shows. Load it yourself (for example from Google Fonts or self-hosted) when you want glyphs.
- **Known `@m3e/web` keyboard quirks** (upstream, not worked around in the catalog): in a filterable multiple-selection ChoicePicker (`m3e-input-chip-set`) the first key after tabbing in only moves focus to the input, a keystroke right after that can be dropped, and the option popup can stay closed after typing; ArrowDown opens it, as the ARIA combobox pattern prescribes. `m3e-date-field` does not auto-advance between segments (use ArrowRight). `m3e-carousel` renders `role=grid` without rows (axe `aria-required-children` is disabled for it only).
- **Accessibility**: `accessibility.label`/`description` are placed on the native control inside the M3E field. M3E renders that control in a shadow root, so `TextField` and `DateTimeInput` reach into it (`m3e-text-field` → `input`/`textarea`, `m3e-date-field` → `m3e-date-input`). That coupling is covered by the accessibility conformance cases below.

## Transports and hosts

The renderer is transport-neutral: everything below only feeds `processor.processMessages()` and forwards the processor's outbound messages. Each lives in its own entry point, so the main entry pulls in none of it.

### `@m3e/a2ui/transport`

Helpers for the A2UI transport bindings:

- `rendererCapabilitiesMetadata(catalogs)` builds the `a2uiRendererCapabilities` metadata (the catalogs' ids as `supportedCatalogIds`) for A2A message metadata or AG-UI `forwardedProps`.
- `messagesFromA2aParts(parts)` reads A2A DataParts with `mimeType: application/a2ui+json`; `a2aDataPart(messages)` builds one.
- `messagesFromMcpToolResult(result)` reads an MCP tool result (`_meta["org.a2ui/ui"]` first, then embedded `a2ui://` resources; `isError` results are ignored); `mcpEmbeddedResource(uri, messages)` builds one.
- `mountSurfaces(processor, element)` mounts an `<a2ui-surface>` per created surface and removes it on delete.

Each reader returns `{ messages, errors }` and never throws.

### `@m3e/a2ui/ag-ui`

Connects an AG-UI agent (anything shaped like `@ag-ui/client`'s `AbstractAgent`; this package imports no `@ag-ui/*` code) to a processor, using the binding of `@ag-ui/a2ui-middleware`: A2UI messages arrive in `a2ui-surface` activities (`a2ui_operations`), and a user action goes back as the next run's `forwardedProps.a2uiAction.userAction`.

```ts
import "@a2ui/lit";
import "@m3e/web/all";
import { HttpAgent } from "@ag-ui/client";
import { connectAgUi } from "@m3e/a2ui/ag-ui";
import { mountSurfaces } from "@m3e/a2ui/transport";

const agent = new HttpAgent({ url: "/agent" });
const connection = connectAgUi(agent, { onError: console.warn });
mountSurfaces(connection.processor, document.querySelector("#surfaces")!);
await connection.run(); // first turn, with a2uiRendererCapabilities in forwardedProps
```

Renderer `error` messages do not start a run (the middleware has no field for them); pass `onRendererError` to forward them yourself.

### `@m3e/a2ui/mcp-apps`

Puts the renderer inside an [MCP Apps](https://github.com/modelcontextprotocol/ext-apps) host such as Claude or ChatGPT, following the official guide "A2UI in MCP Apps". The package ships a prebuilt, self-contained page, `@m3e/a2ui/mcp-app.html` (renderer, `@m3e/web`, styles; no network requests), that a server registers as a `ui://` resource:

```ts
import { McpServer } from "@modelcontextprotocol/server";
import { registerA2uiAppResource, registerAppTool, a2uiToolResult } from "@m3e/a2ui/mcp-apps/server";
import { readMcpAppHtml } from "@m3e/a2ui/mcp-apps/node";

const server = new McpServer({ name: "my-server", version: "1.0.0" });
const resourceUri = "ui://my-server/a2ui";
registerA2uiAppResource(server, { resourceUri, html: readMcpAppHtml });
registerAppTool(server, "show_form", { description: "Shows the form", _meta: { ui: { resourceUri } } }, async () =>
  a2uiToolResult("a2ui://my-server/form", messages, "Here is the form."),
);
```

Inside the page, `bridgeMcpApp(app, { host })` renders the A2UI messages of each tool result and turns every outbound message into a `tools/call` on the server: by default an action calls the tool named by the action with its `context` as arguments (the guide's convention); `actionMapping: "reserved"` uses the MCP extension's reserved tools (`a2ui_action`, `a2ui_error`, …) instead. The action's tool result is rendered in turn. Following the extension's loop-prevention rule, an error raised while applying an `a2ui_error` response is never reported back, and errors are coalesced while one `a2ui_error` call is in flight. Rendering A2UI from tool *input* is off unless you set `toolInputKey`.

Limitations: the page bundles no icon font, so `Icon` shows its ligature name unless the host page provides Material Symbols; to serve another catalog, copy `apps/mcp-app/main.ts`, pass `catalogs` to `bridgeMcpApp`, and bundle it the same way (`rollup.mcp-app.config.js`).

## Testing

`lint`, `test`, `test:unit` and `build:harness` need a built `@m3e/web` (its `dist/` and `dist/custom-elements.json`). They stop with a message when it is missing; build it once from the repo root:

```sh
npm run build -w @m3e/web && npm run cem -w @m3e/web
```

```sh
npm run lint -w @m3e/a2ui   # eslint + mapping, coverage and catalog.json freshness checks
npm test -w @m3e/a2ui       # unit tests, then Playwright (real Chromium, no network)
npm run fetch:official -w @m3e/a2ui   # re-fetch the vendored official fixtures (needs network)
```

- `test/fixtures/official/` holds, unmodified, the 43 official Basic examples and the conformance YAML from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) at the commit pinned in `scripts/fetch-official.mjs` (Apache-2.0, see `NOTICE.md`).
- Every example renders with zero console errors and every rendered component is M3E-backed (`test/e2e/official-examples.spec.ts`).
- `test/e2e/inputs.spec.ts` and `containers.spec.ts` drive each input component with real user input and assert the data model and the exact outbound `action`.
- `test/fixtures/m3e/` holds one example surface per M3E-catalog component (77, same format as the official examples). `test/e2e/m3e-catalog.spec.ts` renders each and asserts, through the content rules in `test/harness/expect-rendered.ts`, that every string the fixture describes is on screen. `test/e2e/m3e-inputs.spec.ts`, `m3e-actions.spec.ts` and `m3e-mixed-catalogs.spec.ts` drive the new components with real input and assert the data model and the exact outbound `action`, including a surface that mixes Basic and M3E components.
- `test/e2e/conformance.spec.ts` runs `adapter_conformance.yaml` and `accessibility.yaml` against this catalog in Chromium. The in-page verifier (`test/conformance/page.ts`) is ported from upstream's Lit adapter harness; clicks and typing are real Playwright input. Deviations and not-applicable clauses are listed with reasons at the top of that file.

### Accessibility, theming and visuals

- `test/e2e/a11y-axe.spec.ts`: `@axe-core/playwright` (WCAG 2.0/2.1/2.2 A and AA plus best-practice rules) finds no serious or critical violation on any example surface (the 43 official, the 77 M3E fixtures, the mixed-catalog surface) under `<m3e-theme>`, in light and in dark, with tabs selected and modals opened. Two exceptions exist, each limited to a selector and explained in the spec: `label-content-name-mismatch` on `m3e-icon-button, m3e-fab` (the visible "text" is an icon-font ligature) and `aria-required-children` on `m3e-carousel, m3e-carousel-grid` (an `@m3e/web` role=grid without rows).
- `test/e2e/a11y-keyboard.spec.ts`: Modal, Tabs, every ChoicePicker style, DateTimeInput, Select, Menu, SplitButton and FabMenu are operated with the keyboard alone, asserting the data model and the outbound action.
- `test/e2e/a11y-motion.spec.ts`: under `prefers-reduced-motion: reduce` nothing is animating on any example surface.
- `test/e2e/a11y-theme.spec.ts` and `test/unit/no-stock-vars.test.mjs`: no stock `--a2ui-*` variable is used in source or in any rendered stylesheet, inline style or computed style; the scheme changes the resolved colours.
- `test/e2e/visual.spec.ts`: six surfaces x light/dark x default/compact density, committed under `test/e2e/__screenshots__/` (no platform suffix: they are rendered on macOS Chromium; regenerate with `--update-snapshots` elsewhere). No icon font is bundled, so icons show as their ligature text in the images.

## License

[MIT](./LICENSE). The vendored fixtures under `test/fixtures/official/` are Apache-2.0.
