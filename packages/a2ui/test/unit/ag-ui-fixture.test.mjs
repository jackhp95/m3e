import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { TARGET, build } from "../../scripts/build-ag-ui-fixture.mjs";

test("the committed AG-UI event fixture is exactly what the generator produces from the vendored official example", async () => {
  assert.equal(await readFile(TARGET, "utf8"), await build());
});
