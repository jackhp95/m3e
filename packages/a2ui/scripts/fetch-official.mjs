#!/usr/bin/env node
// Re-fetches the official A2UI fixtures this package tests against, pinned to one upstream commit.
// Usage: node scripts/fetch-official.mjs   (needs network; the test run itself never does)
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SHA = "c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d";
const REPO = "a2ui-project/a2ui";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "test", "fixtures", "official");

/** Paths copied verbatim; a trailing slash means "every file directly in that folder". */
const FILES = [
  "LICENSE",
  "catalogs/basic/v1/examples/",
  "catalogs/basic/v1/catalog.json",
  // The v1.0 catalog-definition schema (and its common types) the generated catalog document is validated against.
  "specification/v1_0/json/catalog_definition.json",
  "specification/v1_0/json/common_types.json",
  "conformance/core/adapter_conformance.yaml",
  "conformance/core/accessibility.yaml",
  "conformance/adapter/adapter_conformance_v0_9.yaml",
  // The Lit adapter harness our in-page conformance runner is ported from (reference only).
  "typescript/renderers/lit/src/tests/adapter_harness.ts",
];

const get = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "m3e-a2ui-fixture-fetch" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
};

const treeEntries = async () => {
  const res = await get(`https://api.github.com/repos/${REPO}/git/trees/${SHA}?recursive=1`);
  const { tree, truncated } = await res.json();
  if (truncated) throw new Error("upstream tree listing truncated");
  return tree.filter((e) => e.type === "blob");
};

const entries = await treeEntries();
const inFolder = (prefix) =>
  entries.map((e) => e.path).filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"));
const paths = FILES.flatMap((f) => (f.endsWith("/") ? inFolder(f) : [f]));

await rm(OUT, { recursive: true, force: true });
for (const path of paths) {
  const body = Buffer.from(await (await get(`https://raw.githubusercontent.com/${REPO}/${SHA}/${path}`)).arrayBuffer());
  const target = join(OUT, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, body);
}
await writeFile(
  join(OUT, "NOTICE.md"),
  `# Official A2UI fixtures\n\nVendored verbatim, unmodified, from [${REPO}](https://github.com/${REPO}/tree/${SHA}) at commit \`${SHA}\`.\nLicensed under the Apache License 2.0; see [LICENSE](./LICENSE). Copyright Google LLC.\n\nRe-fetch with \`npm run fetch:official -w @m3e/a2ui\`.\n`,
);
console.log(`fetched ${paths.length} files at ${SHA}`);
