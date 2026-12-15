// Checker: every tag / attribute / property / slot / event named in the mapping must exist in the
// @m3e/web custom-elements manifest. `checkMapping` and `checkSourceCoverage` are pure, so the
// node:test suite can feed them bad data; only `readSource` touches the disk.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * @typedef {{ tag: string, attributes?: string[], properties?: string[], slots?: string[], events?: string[] }} Use
 * @typedef {{ element: string, m3e: Use[] }} Entry
 * @typedef {{ components: Record<string, Entry> }} Mapping
 */

/**
 * Flattens a custom-elements manifest to `tagName -> { attributes, properties, slots, events }`.
 * @param {{ modules?: Array<{ declarations?: any[] }> }} manifest
 */
export const indexManifest = (manifest) => {
  /** @type {Map<string, { attributes: Set<string>, properties: Set<string>, slots: Set<string>, events: Set<string> }>} */
  const index = new Map();
  for (const mod of manifest.modules ?? []) {
    for (const d of mod.declarations ?? []) {
      if (!d.customElement || !d.tagName) continue;
      index.set(d.tagName, {
        attributes: new Set((d.attributes ?? []).map((a) => a.name)),
        properties: new Set((d.members ?? []).filter((m) => m.kind === "field").map((m) => m.name)),
        slots: new Set((d.slots ?? []).map((s) => s.name ?? "")),
        events: new Set((d.events ?? []).map((e) => e.name)),
      });
    }
  }
  return index;
};

/**
 * @param {Mapping} mapping
 * @param {{ modules?: Array<{ declarations?: any[] }> }} manifest
 * @returns {string[]} one message per absent name; empty when the mapping is consistent.
 */
export const checkMapping = (mapping, manifest) => {
  const index = indexManifest(manifest);
  /** @type {string[]} */
  const errors = [];
  for (const [component, entry] of Object.entries(mapping.components)) {
    for (const use of entry.m3e) {
      const facts = index.get(use.tag);
      if (!facts) {
        errors.push(`${component}: <${use.tag}> is not in the @m3e/web manifest`);
        continue;
      }
      for (const [kind, names] of /** @type {const} */ ([
        ["attribute", use.attributes],
        ["property", use.properties],
        ["slot", use.slots],
        ["event", use.events],
      ])) {
        for (const name of names ?? []) {
          if (!facts[`${kind === "property" ? "properties" : `${kind}s`}`].has(name)) {
            errors.push(`${component}: <${use.tag}> has no ${kind} "${name}" in the @m3e/web manifest`);
          }
        }
      }
    }
  }
  return errors;
};

/**
 * The elements the catalog actually uses, read from source, must all be declared in the mapping:
 * the mapping may not drift behind the code.
 * @param {Mapping} mapping
 * @param {string} source concatenated TypeScript source of the catalog components
 * @returns {string[]}
 */
export const checkSourceCoverage = (mapping, source) => {
  const declared = new Set(Object.values(mapping.components).flatMap((e) => e.m3e.map((u) => u.tag)));
  const used = new Set([...source.matchAll(/<(m3e-[a-z0-9-]+)/g)].map((m) => m[1]).filter((t) => !t.startsWith("m3e-a2ui-")));
  return [...used].filter((tag) => !declared.has(tag)).map((tag) => `source renders <${tag}> but the mapping does not declare it`);
};

/**
 * The full catalog's elements (`src/m3e/`) may render only tags that coverage.json accounts for:
 * the primary tag of a component, or a tag folded into one.
 * @param {{ components: Record<string, { tag: string | null, folds: string[] }> }} coverage
 * @param {string} source concatenated TypeScript source of the m3e catalog elements
 * @returns {string[]}
 */
export const checkRenderedTags = (coverage, source) => {
  const known = new Set(Object.values(coverage.components).flatMap((e) => [...(e.tag ? [e.tag] : []), ...e.folds]));
  const used = new Set([...source.matchAll(/<(m3e-[a-z0-9-]+)/g)].map((m) => m[1]).filter((t) => !t.startsWith("m3e-a2ui-")));
  return [...used].filter((tag) => !known.has(tag)).map((tag) => `source renders <${tag}> but coverage.json does not account for it`);
};

/** Concatenated TypeScript source under `dir`; `only` limits it to files under (`"m3e"`) or outside (`"basic"`) `dir/m3e`. */
export const readSource = (dir, only) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".ts") && (only === undefined || f.startsWith("m3e/") === (only === "m3e")))
    .map((f) => readFileSync(join(dir, String(f)), "utf8"))
    .join("\n");
