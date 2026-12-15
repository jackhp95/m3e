// A tiny DSL for the hand-written part of the catalog spec, and its compilation to JSON Schema.
// A2UI Dynamic* types are `$ref`s into common_types.json (the relative form the v1.0 spec requires).

const CT = "common_types.json#/$defs/";

/** Dynamic and structural reference types by short name. */
const REFS = {
  S: "DynamicString",
  N: "DynamicNumber",
  B: "DynamicBoolean",
  SL: "DynamicStringList",
  CH: "Child",
  CL: "ChildList",
  ACT: "Action",
};

/** @param {keyof typeof REFS} kind */
const ref = (kind) => (description) => ({ kind: "ref", ref: REFS[kind], description });

export const S = ref("S"); // DynamicString
export const N = ref("N"); // DynamicNumber
export const B = ref("B"); // DynamicBoolean
export const SL = ref("SL"); // DynamicStringList
export const CH = ref("CH"); // Child: the id of one child component
export const CL = ref("CL"); // ChildList: ids or a data template
export const ACT = ref("ACT"); // Action
/** Plain (non-dynamic) scalars. */
export const STR = (description) => ({ kind: "plain", schema: { type: "string" }, description });
export const NUM = (description) => ({ kind: "plain", schema: { type: "number" }, description });
export const INT = (description) => ({ kind: "plain", schema: { type: "integer" }, description });
export const BOOL = (description) => ({ kind: "plain", schema: { type: "boolean" }, description });
/** A string enum with an optional default. */
export const ENUM = (values, description, def) => ({ kind: "plain", schema: { type: "string", enum: values, ...(def === undefined ? {} : { default: def }) }, description });
/** An array of objects. `props` are DSL entries, `required` their names. */
export const ARR = (props, required, description, minItems) => ({ kind: "array", props, required, description, minItems });

const withDescription = (schema, description) => (description ? { ...schema, description } : schema);
const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));

/** Compiles one DSL entry to its JSON Schema. */
export const compile = (entry) => {
  switch (entry.kind) {
    case "ref":
      return withDescription({ $ref: `${CT}${entry.ref}` }, entry.description);
    case "plain": {
      const { type, ...rest } = entry.schema;
      return { type, ...withDescriptionKeys(rest, entry.description) };
    }
    case "array":
      return {
        type: "array",
        ...(entry.description ? { description: entry.description } : {}),
        ...(entry.minItems ? { minItems: entry.minItems } : {}),
        items: {
          type: "object",
          properties: Object.fromEntries(Object.entries(entry.props).map(([k, v]) => [k, compile(v)])),
          required: entry.required,
          additionalProperties: false,
        },
      };
    default:
      throw new Error(`unknown DSL entry kind: ${JSON.stringify(entry)}`);
  }
};

const withDescriptionKeys = (rest, description) => (description ? { description, ...rest } : rest);

export { sortKeys };
