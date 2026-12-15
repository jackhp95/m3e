#!/usr/bin/env node
// Re-fetches Language-Lit's Material 3 Expressive A2UI catalog (MIT), pinned to one upstream commit.
// Its nine extensions (Switch, Select, IconButton, Chip, ListItem, Progress, Carousel,
// SegmentedButtons, Tooltip) are the property shapes `m3eCatalog` keeps (see test/unit/parity.test.mjs).
// Usage: node scripts/fetch-language-lit.mjs   (needs network; the test run itself never does)
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const SHA = "966ab29feb2a8f4dc9b72d7822f6138d3844515e";
const REPO = "Language-Lit/material3-expressive-a2ui";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "test", "fixtures", "language-lit");
const FILES = [
  ["LICENSE", "LICENSE"],
  ["public/a2ui/catalogs/material3/catalog.json", "catalog.json"],
];

const get = async (path) => {
  const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${SHA}/${path}`, {
    headers: { "user-agent": "m3e-a2ui-fixture-fetch" },
  });
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return Buffer.from(await res.arrayBuffer());
};

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const [from, to] of FILES) await writeFile(join(OUT, to), await get(from));
await writeFile(
  join(OUT, "NOTICE.md"),
  `# Language-Lit Material 3 Expressive A2UI catalog\n\nVendored verbatim, unmodified, from [${REPO}](https://github.com/${REPO}/tree/${SHA}) at commit \`${SHA}\`.\nLicensed under the MIT License; see [LICENSE](./LICENSE). Copyright (c) 2026 Romullo Queiroz de Assis Bernardo.\n\nUsed only by the parity test (\`test/unit/parity.test.mjs\`). Re-fetch with \`npm run fetch:language-lit -w @m3e/a2ui\`.\n`,
);
console.log(`fetched ${FILES.length} files at ${SHA}`);
