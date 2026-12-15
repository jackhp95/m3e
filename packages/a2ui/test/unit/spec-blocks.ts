import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Tests run from the package root (`npm test -w @m3e/a2ui`). */
const SPECS = join(process.cwd(), "test", "fixtures", "transport-specs");

/** Where each vendored spec lives and the upstream commit it was fetched at (see each NOTICE.md). */
export const A2A_SPEC = join(SPECS, "a2ui-project", "specification", "v1_0", "extensions", "a2a", "docs", "a2ui_extension_specification.md");
export const MCP_SPEC = join(SPECS, "a2ui-project", "specification", "v1_0", "extensions", "mcp", "docs", "a2ui_extension_specification.md");
export const MCP_APPS_GUIDE = join(SPECS, "a2ui-project", "docs", "site", "src", "content", "docs", "guides", "a2ui-in-mcp-apps.mdx");
export const AG_UI_MIDDLEWARE_INDEX = join(SPECS, "ag-ui-protocol", "middlewares", "a2ui-middleware", "src", "index.ts");

/** Every fenced ```json block of a vendored document that parses, in document order. */
export const jsonBlocks = (file: string): unknown[] =>
  [...readFileSync(file, "utf8").matchAll(/```json\n([\s\S]*?)```/g)].flatMap(([, body]) => {
    try {
      return [JSON.parse(body) as unknown];
    } catch {
      return [];
    }
  });

/** The one block satisfying `predicate`; throws if there is not exactly one, so a spec rewording fails loudly. */
export const theBlock = <T = Record<string, unknown>>(file: string, predicate: (block: unknown) => boolean): T => {
  const found = jsonBlocks(file).filter(predicate);
  if (found.length !== 1) throw new Error(`expected exactly one matching block in ${file}, found ${found.length}`);
  return found[0] as T;
};

export const has = (value: unknown, ...path: string[]): boolean =>
  path.every((key, i) => {
    const node = path.slice(0, i).reduce<unknown>((n, k) => (n as Record<string, unknown> | undefined)?.[k], value);
    return typeof node === "object" && node !== null && key in node;
  });
