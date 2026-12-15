import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkMapping, checkRenderedTags, checkSourceCoverage, readSource } from "../../scripts/lib/check-mapping.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const mapping = JSON.parse(readFileSync(join(root, "mapping.json"), "utf8"));
const manifestFile = createRequire(import.meta.url).resolve("@m3e/web/custom-elements.json");
const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));

const BASIC = [
  "Text", "Image", "Icon", "Video", "AudioPlayer", "Row", "Column", "List", "Card",
  "Tabs", "Modal", "Divider", "Button", "TextField", "CheckBox", "ChoicePicker", "Slider", "DateTimeInput",
];

test("the shipped mapping covers exactly the 18 Basic components and is consistent with @m3e/web", () => {
  assert.deepEqual(Object.keys(mapping.components).sort(), [...BASIC].sort());
  assert.deepEqual(checkMapping(mapping, manifest), []);
});

test("every M3E element the source renders is declared in the mapping", () => {
  const source = readSource(join(root, "src"), "basic");
  assert.deepEqual(checkSourceCoverage(mapping, source), []);
});

test("a mapping with a bad tag, attribute, property, slot and event fails, naming each", () => {
  const bad = structuredClone(mapping);
  bad.components.Button.m3e[0].attributes.push("not-an-attribute");
  bad.components.Button.m3e[0].events.push("not-an-event");
  bad.components.Button.m3e[0].slots.push("not-a-slot");
  bad.components.Slider.m3e[1].properties.push("notAProperty");
  bad.components.Card.m3e.push({ tag: "m3e-not-an-element" });
  const errors = checkMapping(bad, manifest);
  assert.equal(errors.length, 5, errors.join("\n"));
  for (const needle of ["not-an-attribute", "not-an-event", "not-a-slot", "notAProperty", "m3e-not-an-element"]) {
    assert.ok(errors.some((e) => e.includes(needle)), `expected an error naming ${needle}`);
  }
});

test("the CLI exits non-zero on a deliberately bad mapping and zero on the real one", () => {
  const dir = mkdtempSync(join(tmpdir(), "a2ui-mapping-"));
  const bad = structuredClone(mapping);
  bad.components.Button.m3e[0].attributes.push("not-an-attribute");
  const badFile = join(dir, "bad.json");
  writeFileSync(badFile, JSON.stringify(bad));
  const cli = join(root, "scripts", "check-mapping.mjs");

  const failing = spawnSync("node", [cli, "--mapping", badFile], { encoding: "utf8" });
  assert.equal(failing.status, 1);
  assert.match(failing.stderr, /not-an-attribute/);

  const passing = spawnSync("node", [cli], { encoding: "utf8" });
  assert.equal(passing.status, 0, passing.stderr);
});

test("source coverage catches an element the mapping forgot", () => {
  const errors = checkSourceCoverage(mapping, "html`<m3e-fab></m3e-fab><m3e-a2ui-row></m3e-a2ui-row><m3e-button>`");
  assert.deepEqual(errors, ["source renders <m3e-fab> but the mapping does not declare it"]);
});

test("the m3e catalog elements render only tags that coverage.json accounts for", () => {
  const coverage = JSON.parse(readFileSync(join(root, "coverage.json"), "utf8"));
  assert.deepEqual(checkRenderedTags(coverage, readSource(join(root, "src"), "m3e")), []);
});

test("a rendered tag missing from coverage.json is reported", () => {
  const coverage = { components: { Fab: { tag: "m3e-fab", folds: [] } } };
  assert.deepEqual(checkRenderedTags(coverage, "html`<m3e-fab></m3e-fab><m3e-a2ui-x></m3e-a2ui-x><m3e-nope>`"), ["source renders <m3e-nope> but coverage.json does not account for it"]);
});
