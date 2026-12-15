#!/usr/bin/env node
// Fails when mapping.json names an M3E tag, attribute, property, slot or event that the @m3e/web
// custom-elements manifest does not have, or when the Basic component source renders an M3E element the
// mapping does not declare, or src/m3e renders one coverage.json does not account for. Build the manifest first: `npm run build -w @m3e/web && npm run cem -w @m3e/web`.
//
// Usage: node scripts/check-mapping.mjs [--mapping <file>] [--manifest <file>]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkMapping, checkRenderedTags, checkSourceCoverage, readSource } from "./lib/check-mapping.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");

const flag = (name) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
};

const manifestPath = () => {
  const explicit = flag("--manifest");
  if (explicit) return resolve(explicit);
  return createRequire(import.meta.url).resolve("@m3e/web/custom-elements.json");
};

const read = (path) => JSON.parse(readFileSync(path, "utf8"));

const mappingPath = resolve(flag("--mapping") ?? join(root, "mapping.json"));
const mapping = read(mappingPath);
const errors = [
  ...checkMapping(mapping, read(manifestPath())),
  ...(flag("--mapping") ? [] : checkSourceCoverage(mapping, readSource(join(root, "src"), "basic"))),
  ...(flag("--mapping") ? [] : checkRenderedTags(read(join(root, "coverage.json")), readSource(join(root, "src"), "m3e"))),
];

if (errors.length > 0) {
  console.error(`mapping check failed (${errors.length}):\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
const uses = Object.values(mapping.components).reduce((n, e) => n + e.m3e.length, 0);
console.log(`mapping ok: ${Object.keys(mapping.components).length} components, ${uses} m3e element uses`);
