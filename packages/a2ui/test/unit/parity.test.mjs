// Parity with Language-Lit's Material 3 Expressive A2UI catalog (MIT, vendored): for each of the nine
// shared components, every property they define exists here with the same name and type, and the same
// properties are required. m3e-only properties are allowed if optional; they are listed below.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { LANGUAGE_LIT } from "../../scripts/lib/catalog-spec.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const theirs = JSON.parse(readFileSync(join(root, "test", "fixtures", "language-lit", "catalog.json"), "utf8"));
const ours = JSON.parse(readFileSync(join(root, "catalog.json"), "utf8"));

/** m3e-only optional properties per component (documented in the README). */
const EXTRAS = {
  Switch: ["icons"],
  Select: ["clearable", "errorText", "hintText", "required"],
  IconButton: ["selected", "shape", "size", "toggle", "variant", "width"],
  Chip: ["icon", "variant"],
  ListItem: ["leadingIcon", "trailingText"],
  Progress: ["bufferValue", "variant"],
  Carousel: ["variant"],
  SegmentedButtons: [],
  Tooltip: ["hideDelay", "position", "showDelay"],
};

const ABSOLUTE = /https:\/\/a2ui\.org\/specification\/v1_0\/common_types\.json/g;
/** A property's type: its schema with prose removed and the common-types URL made relative. */
const shape = (schema) =>
  JSON.parse(
    JSON.stringify(schema, (key, value) => (key === "description" ? undefined : value)).replace(ABSOLUTE, "common_types.json"),
  );
/** The component's own properties/required and whether it mixes in Checkable. */
const parts = (def) => {
  const inner = def.allOf ? def.allOf.find((a) => a.properties) : def;
  return { properties: inner.properties, required: inner.required, checkable: JSON.stringify(def.allOf ?? []).includes("Checkable") };
};

test("the Language-Lit components named in the spec are exactly the nine decided", () => {
  assert.deepEqual([...LANGUAGE_LIT].sort(), Object.keys(EXTRAS).sort());
});

for (const name of LANGUAGE_LIT) {
  test(`${name}: property names and types equal Language-Lit's; extras are optional and listed`, () => {
    const a = parts(theirs.components[name]);
    const b = parts(ours.components[name]);
    assert.equal(b.checkable, a.checkable, "Checkable mixin");
    for (const [prop, schema] of Object.entries(a.properties)) {
      assert.ok(prop in b.properties, `${name}.${prop} is missing`);
      assert.deepEqual(shape(b.properties[prop]), shape(schema), `${name}.${prop} type differs`);
    }
    assert.deepEqual([...b.required].sort(), [...a.required].sort(), "required");
    const extras = Object.keys(b.properties).filter((p) => !(p in a.properties)).sort();
    assert.deepEqual(extras, [...EXTRAS[name]].sort(), `${name} m3e-only properties`);
    assert.deepEqual(extras.filter((p) => b.required.includes(p)), [], "extras must be optional");
  });
}

test("the vendored Language-Lit catalog is the pinned, licensed copy", () => {
  const notice = readFileSync(join(root, "test", "fixtures", "language-lit", "NOTICE.md"), "utf8");
  assert.match(notice, /966ab29feb2a8f4dc9b72d7822f6138d3844515e/);
  assert.match(readFileSync(join(root, "test", "fixtures", "language-lit", "LICENSE"), "utf8"), /MIT License/);
});
