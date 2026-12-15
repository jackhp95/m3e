import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import commonjs from "@rollup/plugin-commonjs";
import resolve from "@rollup/plugin-node-resolve";
import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";

/**
 * Bundles `apps/mcp-app/main.ts` into ONE html file, `dist/mcp-app.html`: renderer, @m3e/web and its CSS
 * all inline, no external fetches, so a server can register it as a `ui://` resource that an MCP host
 * loads into a sandboxed `srcdoc` iframe. (The Material Symbols font is not bundled; Icon falls back to
 * its ligature text. Add `<link>`s yourself and declare their origins in the resource's `_meta.ui.csp`.)
 */
const inlineIntoHtml = () => ({
  name: "inline-into-html",
  generateBundle(_options, bundle) {
    const chunks = Object.values(bundle).filter((file) => file.type === "chunk");
    if (chunks.length !== 1) throw new Error(`expected one chunk, got ${chunks.length}`);
    const [chunk] = chunks;
    // A literal closing script tag inside the code would end the inline script early.
    const script = chunk.code.replace(/<\/script/gi, "<\\/script");
    const template = readFileSync("apps/mcp-app/template.html", "utf8");
    mkdirSync("dist", { recursive: true });
    writeFileSync("dist/mcp-app.html", template.replace("/*__SCRIPT__*/", () => script));
    delete bundle[chunk.fileName];
  },
});

/** web_core imports its v0.8 JSON schemas; this avoids adding @rollup/plugin-json for one bundle. */
const json = () => ({
  name: "json",
  transform: (code, id) => (id.endsWith(".json") ? { code: `export default ${code};`, map: null } : null),
});

export default {
  input: "apps/mcp-app/main.ts",
  output: { dir: "dist-mcp-app", format: "esm", entryFileNames: "main.js", inlineDynamicImports: true },
  plugins: [
    json(),
    resolve({ browser: true }),
    commonjs(),
    typescript({ tsconfig: "./tsconfig.mcp-app.json", noEmitOnError: true }),
    terser({ format: { comments: false } }),
    inlineIntoHtml(),
  ],
  onwarn(warning, warn) {
    // Third-party comments Rollup cannot place (zod) are noise, not a defect of this bundle.
    if (["CIRCULAR_DEPENDENCY", "THIS_IS_UNDEFINED", "INVALID_ANNOTATION"].includes(warning.code)) return;
    warn(warning);
  },
};
