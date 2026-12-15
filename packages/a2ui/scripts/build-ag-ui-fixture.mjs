#!/usr/bin/env node
// Regenerates test/fixtures/ag-ui/interactive-button.events.json from the vendored official example.
// Usage: node scripts/build-ag-ui-fixture.mjs   (offline; the unit test fails if the committed file drifts)
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { agUiEventsFor } from "./lib/ag-ui-fixture.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "test", "fixtures");
export const SOURCE = join(root, "official", "catalogs", "basic", "v1", "examples", "scaffold-interactive-button.json");
export const TARGET = join(root, "ag-ui", "interactive-button.events.json");

export const build = async () => `${JSON.stringify(agUiEventsFor(JSON.parse(await readFile(SOURCE, "utf8")).messages), null, 2)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(TARGET, await build());
  console.log(`wrote ${TARGET}`);
}
