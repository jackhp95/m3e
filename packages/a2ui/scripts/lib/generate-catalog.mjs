// Deterministic generator of the m3e A2UI catalog document.
//
//   property schemas   <- the @m3e/web custom-elements manifest (CEM attribute types, enums, descriptions)
//   behaviour          <- scripts/lib/catalog-spec.mjs (binding, actions, child slots, folded children)
//   Basic components   <- the A2UI Basic catalog document, by identity
//
// `generateCatalog` is pure: the same inputs always give the same document, key order included.
import { compile } from "./schema-dsl.mjs";

export const CATALOG_ID = "https://jackhp95.github.io/m3e/a2ui/catalog.json";
const CT = "common_types.json#/$defs/";

/** CEM attributes that are never useful to an A2UI agent (form plumbing, link plumbing, i18n strings). */
const NOISE = /^(name|htmlFor|pointerTypes|buttons|validationMessages|type|href|target|rel|download|undefined)$|Label$/;

const oneLine = (text) => (text ?? "").replace(/\s+/g, " ").trim();
const firstSentence = (text) => oneLine(text).match(/^.*?[.!?](?=\s|$)/)?.[0] ?? oneLine(text);
const unquote = (text) => text.trim().replace(/^['"]|['"]$/g, "");

/**
 * The JSON Schema for one CEM attribute, or `undefined` when its type has no A2UI counterpart
 * (Dates, functions, element references, ...).
 * @param {{ type?: { text: string }, parsedType?: { text: string }, default?: string, description?: string }} attr
 */
export const deriveProp = (attr) => {
  const description = oneLine(attr.description);
  const parts = (attr.parsedType?.text ?? attr.type?.text ?? "")
    .split("|")
    .map((p) => p.trim())
    .filter((p) => p && p !== "null" && p !== "undefined");
  if (parts.length === 0) return undefined;
  if (parts.length > 1 || /^['"]/.test(parts[0])) {
    if (!parts.every((p) => /^(['"])[^'"]+\1$/.test(p))) return undefined;
    const values = parts.map(unquote);
    const def = attr.default === undefined ? undefined : unquote(attr.default);
    return { type: "string", ...(description ? { description } : {}), enum: values, ...(def !== undefined && values.includes(def) ? { default: def } : {}) };
  }
  const ref = { boolean: "DynamicBoolean", string: "DynamicString", number: "DynamicNumber" }[parts[0]];
  return ref ? { $ref: `${CT}${ref}`, ...(description ? { description } : {}) } : undefined;
};

/** Index of a parsed manifest (`parseManifest` from `@m3e/mcp`) by tag name. */
const byTag = (components) => new Map(components.map((c) => [c.tagName, c]));

/** The CEM-derived properties of `tag`, filtered by the spec's `include` / `exclude`. */
const cemProps = (cem, spec, where) => {
  const attrs = new Map((cem.attributes ?? []).filter((a) => a.fieldName).map((a) => [a.fieldName, a]));
  const wanted = spec.include ?? [...attrs.keys()].filter((n) => !NOISE.test(n));
  const missing = wanted.filter((n) => !attrs.has(n));
  if (missing.length > 0) throw new Error(`${where}: <${cem.tagName}> has no attribute ${missing.join(", ")} (spec include list)`);
  const skipped = new Set(spec.exclude ?? []);
  const out = {};
  for (const name of wanted.filter((n) => !skipped.has(n)).sort()) {
    const schema = deriveProp(attrs.get(name));
    if (schema) out[name] = schema;
    else if (spec.include) throw new Error(`${where}: attribute ${name} of <${cem.tagName}> has no A2UI type (${attrs.get(name).type?.text})`);
  }
  return out;
};

/** One new component's definition. */
const componentDefinition = (name, spec, cem) => {
  const hand = Object.fromEntries(Object.entries(spec.props ?? {}).map(([k, v]) => [k, compile(v)]));
  const derived = cemProps(cem, spec, name);
  const defaults = spec.defaults ?? {};
  for (const [k, v] of Object.entries(defaults)) if (derived[k]) derived[k] = { ...derived[k], default: v };
  const properties = {
    component: { const: name },
    ...hand,
    ...Object.fromEntries(Object.entries(derived).filter(([k]) => !(k in hand))),
    weight: { $ref: "#/$defs/Weight" },
  };
  const required = ["component", ...(spec.required ?? [])];
  const unknown = required.filter((r) => !(r in properties));
  if (unknown.length > 0) throw new Error(`${name}: required names no property: ${unknown.join(", ")}`);
  const description = spec.description ?? firstSentence(cem.description);
  const inner = { type: "object", properties, required };
  return spec.checkable
    ? { type: "object", description, allOf: [{ $ref: `${CT}Checkable` }, inner] }
    : { type: "object", description, ...{ properties, required } };
};

/** The Markdown prompt text for the model: shared rules, then one line per component. */
export const buildInstructions = (coverage, spec, cemByTag, basicDoc) => {
  const lines = Object.entries(coverage.components).map(([name, entry]) => {
    if (entry.basic) {
      const basic = oneLine(basicDoc.components[name].description ?? "");
      return `- **${name}**${entry.tag ? ` (\`${entry.tag}\`)` : ""}: ${basic ? `${firstSentence(basic)} ` : ""}Basic-catalog component, same properties as in the Basic catalog.`.replace(/ +$/, "");
    }
    const s = spec[name];
    const cem = cemByTag.get(entry.tag);
    return `- **${name}** (\`${entry.tag}\`): ${s.description ?? firstSentence(cem.description)} ${s.usage}`.replace(/ +$/, "");
  });
  return [
    "Material 3 Expressive components drawn with @m3e/web. It includes the 18 Basic-catalog components (Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card, Tabs, Modal, Divider, Button, TextField, CheckBox, ChoicePicker, Slider, DateTimeInput) with their Basic properties, so this catalog is enough on its own.",
    "",
    "## Rules",
    "",
    "1. Layout: use Row and Column to arrange components; `weight` only on a direct child of a Row or Column. Never invent components or properties.",
    "2. Choose by intent: one primary action per screen (Button primary or Fab), IconButton for secondary toolbar actions, Chip/FilterChips for small filters, Switch for an immediate on/off setting, CheckBox for a choice confirmed later by a submit.",
    "3. Inputs bind to the data model: give `value` a `{\"@path\": \"/...\"}`, and put the `@checks` on the input. Do not create Text components to show validation errors.",
    "4. Structured components take their entries as arrays (`options`, `items`, `steps`, `actions`); entries that hold a component take its id in `child`. Do not nest a Child where an array of plain entries is asked for.",
    "5. Dates and times are ISO 8601 strings in the user's local time zone (`2026-12-15T09:30:00-07:00`; date-only `2026-12-15`).",
    "6. Icons are Material Symbols names (`home`, `search`, `shoppingCart`). Every icon-only control needs a `label` for its accessible name.",
    "7. To mix catalogs in one surface, set `@catalogId` on a component; the Basic catalog id is `https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json`.",
    "",
    "## Components",
    "",
    ...lines,
  ].join("\n");
};

/**
 * @param {{
 *   cem: Array<{ tagName: string, description: string, attributes: any[] }>,
 *   spec: Record<string, any>,
 *   coverage: { components: Record<string, { tag: string | null, folds: string[], basic?: boolean }> },
 *   basicDoc: Record<string, any>,
 * }} input
 */
export const generateCatalog = ({ cem, spec, coverage, basicDoc }) => {
  const cemByTag = byTag(cem);
  const components = {};
  for (const [name, entry] of Object.entries(coverage.components)) {
    if (entry.basic) {
      if (!basicDoc.components[name]) throw new Error(`${name}: marked basic but absent from the Basic catalog`);
      components[name] = basicDoc.components[name];
      continue;
    }
    const s = spec[name];
    if (!s) throw new Error(`${name}: in coverage.json but has no entry in catalog-spec.mjs`);
    if (s.tag !== entry.tag) throw new Error(`${name}: spec tag ${s.tag} differs from coverage tag ${entry.tag}`);
    const tagCem = cemByTag.get(entry.tag);
    if (!tagCem) throw new Error(`${name}: <${entry.tag}> is not in the manifest`);
    components[name] = componentDefinition(name, s, tagCem);
  }
  for (const name of Object.keys(spec)) if (!coverage.components[name]) throw new Error(`${name}: in catalog-spec.mjs but not in coverage.json`);
  const names = Object.keys(components);
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: CATALOG_ID,
    protocolVersion: "1.0",
    title: "M3E A2UI Catalog",
    description: "Material 3 Expressive components for A2UI, drawn with @m3e/web, including the 18 Basic components.",
    catalogId: CATALOG_ID,
    instructions: buildInstructions(coverage, spec, cemByTag, basicDoc),
    components,
    functions: basicDoc.functions,
    $defs: {
      anyComponent: { oneOf: names.map((n) => ({ $ref: `#/components/${n}` })), discriminator: { propertyName: "component" } },
      anyFunction: basicDoc.$defs.anyFunction,
      Weight: basicDoc.$defs.Weight,
    },
  };
};

export const serialize = (doc) => `${JSON.stringify(doc, null, 2)}\n`;
