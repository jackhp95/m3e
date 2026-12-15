#!/usr/bin/env node
// Fails when a tag in the @m3e/web manifest is not accounted for in coverage.json (or is accounted for
// twice, or names an unknown tag). Build the manifest first: `npm run build -w @m3e/web && npm run cem -w @m3e/web`.
//
// Usage: node scripts/check-coverage.mjs [--coverage <file>] [--manifest <file>]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { checkCoverage, coverageCounts, manifestTags } from "./lib/check-coverage.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const flag = (name) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
};
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

const manifest = read(flag("--manifest") ?? createRequire(import.meta.url).resolve("@m3e/web/custom-elements.json"));
const coverage = read(resolve(flag("--coverage") ?? join(root, "coverage.json")));
const tags = manifestTags(manifest);
const errors = checkCoverage(coverage, tags);

if (errors.length > 0) {
  console.error(`coverage check failed (${errors.length}):\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  process.exit(1);
}
const { components, folded, excluded } = coverageCounts(coverage);
const primaries = tags.length - folded - excluded;
console.log(`coverage ok: ${tags.length} tags = ${primaries} component tags + ${folded} folded + ${excluded} excluded (${components} catalog components)`);
