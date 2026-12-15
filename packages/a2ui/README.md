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
- **Accessibility**: `accessibility.label`/`description` are placed on the native control inside the M3E field. M3E renders that control in a shadow root, so `TextField` and `DateTimeInput` reach into it (`m3e-text-field` → `input`/`textarea`, `m3e-date-field` → `m3e-date-input`). That coupling is covered by the accessibility conformance cases below.

## Testing

`build`, `lint`, `test`, `test:unit` and `build:harness` need a built `@m3e/web` (its `dist/` and `dist/custom-elements.json`). They stop with a message when it is missing; build it once from the repo root:

```sh
npm run build -w @m3e/web && npm run cem -w @m3e/web
```

```sh
npm run lint -w @m3e/a2ui   # eslint + mapping manifest check
npm test -w @m3e/a2ui       # unit tests, then Playwright (real Chromium, no network)
npm run fetch:official -w @m3e/a2ui   # re-fetch the vendored official fixtures (needs network)
```

- `test/fixtures/official/` holds, unmodified, the 43 official Basic examples and the conformance YAML from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) at the commit pinned in `scripts/fetch-official.mjs` (Apache-2.0, see `NOTICE.md`).
- Every example renders with zero console errors and every rendered component is M3E-backed (`test/e2e/official-examples.spec.ts`).
- `test/e2e/inputs.spec.ts` and `containers.spec.ts` drive each input component with real user input and assert the data model and the exact outbound `action`.
- `test/e2e/conformance.spec.ts` runs `adapter_conformance.yaml` and `accessibility.yaml` against this catalog in Chromium. The in-page verifier (`test/conformance/page.ts`) is ported from upstream's Lit adapter harness; clicks and typing are real Playwright input. Deviations and not-applicable clauses are listed with reasons at the top of that file.

## License

[MIT](./LICENSE). The vendored fixtures under `test/fixtures/official/` are Apache-2.0.
