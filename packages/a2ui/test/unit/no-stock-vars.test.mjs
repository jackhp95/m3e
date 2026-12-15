/**
 * No stock `--a2ui-*` theme variable is used: this renderer draws with `<m3e-*>` elements and takes its look
 * from `<m3e-theme>`, never from the stock A2UI element styling. (The rendered-page counterpart is
 * test/e2e/a11y-theme.spec.ts.)
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

test("no source file under src/ reads or sets a --a2ui-* variable", () => {
  const offenders = walk("src")
    .filter((f) => /\.(ts|css)$/.test(f))
    .filter((f) => /--a2ui-/.test(readFileSync(f, "utf8")));
  assert.deepEqual(offenders, []);
});
