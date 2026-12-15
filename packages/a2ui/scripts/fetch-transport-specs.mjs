#!/usr/bin/env node
// Re-fetches the transport specifications this package's transport tests read, each pinned to one
// upstream commit. Usage: node scripts/fetch-transport-specs.mjs   (needs network; tests never do)
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "test", "fixtures", "transport-specs");

const SOURCES = [
  {
    repo: "a2ui-project/a2ui",
    sha: "c6a297ae46567cdb1f3b5b8cf534a2bd0afccb2d",
    license: "Apache License 2.0, Copyright Google LLC",
    files: [
      "LICENSE",
      "specification/v1_0/extensions/a2a/docs/a2ui_extension_specification.md",
      "specification/v1_0/extensions/mcp/docs/a2ui_extension_specification.md",
      "specification/v1_0/docs/a2ui_protocol.md",
      "docs/site/src/content/docs/guides/a2ui-in-mcp-apps.mdx",
    ],
  },
  {
    repo: "ag-ui-protocol/ag-ui",
    sha: "e1a053f36e674ffcb3c3157c2611dbad600263c0",
    license: "MIT",
    files: [
      "LICENSE",
      "middlewares/a2ui-middleware/README.md",
      "middlewares/a2ui-middleware/src/types.ts",
      "middlewares/a2ui-middleware/src/index.ts",
    ],
  },
];

const get = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "m3e-a2ui-fixture-fetch" } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
};

await rm(OUT, { recursive: true, force: true });
for (const { repo, sha, license, files } of SOURCES) {
  const dir = join(OUT, repo.split("/")[0]);
  for (const path of files) {
    const target = join(dir, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, await get(`https://raw.githubusercontent.com/${repo}/${sha}/${path}`));
  }
  await writeFile(
    join(dir, "NOTICE.md"),
    `# ${repo}\n\nVendored verbatim, unmodified, from [${repo}](https://github.com/${repo}/tree/${sha}) at commit \`${sha}\`.\nLicense: ${license}; see [LICENSE](./LICENSE).\n\nRe-fetch with \`npm run fetch:transport-specs -w @m3e/a2ui\`.\n`,
  );
}
console.log(`fetched ${SOURCES.map((s) => `${s.repo}@${s.sha.slice(0, 7)}`).join(", ")}`);
