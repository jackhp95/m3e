import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkCoverage, coverageCounts, manifestTags } from "../../scripts/lib/check-coverage.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const coverage = JSON.parse(readFileSync(join(root, "coverage.json"), "utf8"));
const manifest = JSON.parse(readFileSync(createRequire(import.meta.url).resolve("@m3e/web/custom-elements.json"), "utf8"));
const tags = manifestTags(manifest);

test("the shipped coverage accounts for every manifest tag exactly once", () => {
  assert.equal(tags.length, 154);
  assert.deepEqual(checkCoverage(coverage, tags), []);
  const { components, folded, excluded } = coverageCounts(coverage);
  assert.equal(tags.length, components - Object.values(coverage.components).filter((c) => !c.tag).length + folded + excluded);
});

test("a manifest tag in none of component / folded / excluded fails", () => {
  const bad = structuredClone(coverage);
  delete bad.excluded["m3e-ripple"];
  assert.deepEqual(checkCoverage(bad, tags), ["m3e-ripple is in the manifest but is not a component, folded, or excluded"]);
});

test("a tag in more than one place fails, naming each place", () => {
  const bad = structuredClone(coverage);
  bad.excluded["m3e-switch"] = "also excluded";
  const [error, ...rest] = checkCoverage(bad, tags);
  assert.deepEqual(rest, []);
  assert.match(error, /m3e-switch is in more than one place: component Switch; excluded/);
  const twice = structuredClone(coverage);
  twice.components.Select.folds.push("m3e-option-panel");
  assert.match(checkCoverage(twice, tags)[0], /m3e-option-panel is in more than one place/);
});

test("a tag that is not in the manifest fails", () => {
  const bad = structuredClone(coverage);
  bad.components.Switch.folds.push("m3e-not-a-tag");
  bad.excluded["m3e-also-not"] = "reason";
  const errors = checkCoverage(bad, tags);
  assert.equal(errors.length, 2);
  assert.ok(errors.every((e) => /is not in the @m3e\/web manifest/.test(e)));
});

test("an exclusion without a reason fails", () => {
  const bad = structuredClone(coverage);
  bad.excluded["m3e-ripple"] = " ";
  assert.deepEqual(checkCoverage(bad, tags), ["m3e-ripple is excluded without a reason"]);
});
