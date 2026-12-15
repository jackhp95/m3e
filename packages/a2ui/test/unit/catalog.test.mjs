import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import Ajv2020 from "ajv/dist/2020.js";
import { Catalog } from "@a2ui/web_core";

import { fresh, OUTPUTS } from "../../scripts/generate-catalog.mjs";
import { CATALOG_ID } from "../../scripts/lib/generate-catalog.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SPEC_DIR = join(root, "test", "fixtures", "official", "specification", "v1_0", "json");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const doc = read(OUTPUTS[0]);

test("generation is deterministic: two fresh generations are byte-identical", async () => {
  assert.equal(await fresh(), await fresh());
});

test("the committed catalog.json and the served docs/a2ui copy equal a fresh generation, byte for byte", async () => {
  const text = await fresh();
  for (const file of OUTPUTS) assert.equal(readFileSync(file, "utf8"), text, `${file} is stale: run npm run generate -w @m3e/a2ui`);
});

test("the document validates against the official v1.0 catalog_definition.json", () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  ajv.addSchema(read(join(SPEC_DIR, "common_types.json")));
  const validate = ajv.compile(read(join(SPEC_DIR, "catalog_definition.json")));
  const valid = validate(doc);
  assert.ok(valid, JSON.stringify(validate.errors?.slice(0, 5), null, 1));
});

test("an invalid document fails the same validation (the validator is real)", () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  ajv.addSchema(read(join(SPEC_DIR, "common_types.json")));
  const validate = ajv.compile(read(join(SPEC_DIR, "catalog_definition.json")));
  const withoutId = { ...doc, catalogId: undefined };
  assert.equal(validate(withoutId), false);
  assert.equal(validate({ ...doc, components: { Surface: doc.components.Switch } }), false);
});

test("the catalog id, protocol version and component set are the decided ones", () => {
  assert.equal(doc.catalogId, "https://jackhp95.github.io/m3e/a2ui/catalog.json");
  assert.equal(doc.catalogId, CATALOG_ID);
  assert.equal(doc.protocolVersion, "1.0");
  assert.equal(Object.keys(doc.components).length, 77);
  assert.equal(doc.$defs.anyComponent.oneOf.length, 77);
});

test("the document uses the relative common_types.json $ref form, never absolute", () => {
  const refs = [...JSON.stringify(doc).matchAll(/"\$ref":"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 100);
  const bad = refs.filter((r) => !/^(common_types\.json#\/\$defs\/\w+|#\/\$defs\/\w+|#\/components\/\w+|#\/functions\/\w+)$/.test(r));
  assert.deepEqual(bad, []);
});

test("web_core loads the document and writes the same document back", () => {
  const catalog = Catalog.fromJson(doc);
  assert.equal(catalog.id, CATALOG_ID);
  assert.equal(catalog.components.size, 77);
  assert.deepEqual(catalog.toJson(), doc);
});

test("no new component collides with a Basic name, and the 18 Basic components are carried by identity", () => {
  const basic = read(join(root, "test", "fixtures", "official", "catalogs", "basic", "v1", "catalog.json"));
  for (const name of Object.keys(basic.components)) assert.deepEqual(doc.components[name], basic.components[name], name);
  assert.equal(Object.keys(doc.components).filter((n) => !(n in basic.components)).length, 59);
});
