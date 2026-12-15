#!/usr/bin/env node
// Regenerates the m3e A2UI catalog document from the @m3e/web manifest, the hand-written spec and the
// Basic catalog. Writes packages/a2ui/catalog.json and its served copy docs/a2ui/catalog.json.
//
//   node scripts/generate-catalog.mjs           write both files
//   node scripts/generate-catalog.mjs --check   fail if either committed file differs from a fresh generation
//
// Needs the built manifest and @m3e/mcp: `npm run build -w @m3e/web && npm run cem -w @m3e/web && npm run build -w @m3e/mcp`.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { generateCatalog, serialize } from "./lib/generate-catalog.mjs";
import { SPEC } from "./lib/catalog-spec.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
export const OUTPUTS = [join(root, "catalog.json"), resolve(root, "..", "..", "docs", "a2ui", "catalog.json")];

/** The fresh document and its serialization. Reuses `@m3e/mcp`'s manifest parsing. */
export const fresh = async () => {
  const mcpEntry = require.resolve("@m3e/mcp");
  const manifestModule = join(dirname(mcpEntry), "manifest.js");
  if (!existsSync(manifestModule)) throw new Error("build @m3e/mcp first: npm run build -w @m3e/mcp");
  const { parseManifest } = await import(pathToFileURL(manifestModule).href);
  const cem = parseManifest(JSON.parse(readFileSync(require.resolve("@m3e/web/custom-elements.json"), "utf8")));
  const { basicCatalog } = await import("@a2ui/web_core/catalogs/basic/v1");
  const coverage = JSON.parse(readFileSync(join(root, "coverage.json"), "utf8"));
  const doc = generateCatalog({ cem, spec: SPEC, coverage, basicDoc: basicCatalog.toJson() });
  return serialize(doc);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = await fresh();
  if (process.argv.includes("--check")) {
    const stale = OUTPUTS.filter((f) => !existsSync(f) || readFileSync(f, "utf8") !== text);
    if (stale.length > 0) {
      console.error(`catalog out of date: ${stale.join(", ")}\nrun: npm run generate -w @m3e/a2ui`);
      process.exit(1);
    }
    console.log("catalog.json ok: committed files match a fresh generation");
  } else {
    for (const f of OUTPUTS) {
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, text);
    }
    console.log(`wrote ${OUTPUTS.length} files (${text.length} bytes)`);
  }
}
