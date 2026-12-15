import { copyFileSync, mkdirSync } from "node:fs";
import commonjs from "@rollup/plugin-commonjs";
import resolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";

/**
 * Bundles the two transport e2e pages into `harness-dist/`:
 *  - `ag-ui.html`: a real `@ag-ui/client` agent replaying recorded events into the M3E renderer;
 *  - `mcp-host.html`: an MCP Apps host (ext-apps `AppBridge`) with an in-memory MCP server, plus a copy of
 *    `dist/mcp-app.html` (built by `build:mcp-app`) as `mcp-app.html` for it to load.
 */
const json = () => ({
  name: "json",
  transform: (code, id) => (id.endsWith(".json") ? { code: `export default ${code};`, map: null } : null),
});

const page = (name, input, html, extra = () => undefined) => ({
  input,
  output: { dir: "harness-dist", format: "esm", entryFileNames: `${name}.js`, inlineDynamicImports: true },
  plugins: [
    json(),
    resolve({ browser: true }),
    commonjs(),
    typescript({ tsconfig: "./tsconfig.harness.json", noEmitOnError: true, outDir: "harness-dist", declaration: false, declarationMap: false }),
    {
      name: "copy-html",
      writeBundle() {
        mkdirSync("harness-dist", { recursive: true });
        copyFileSync(html, `harness-dist/${name}.html`);
        extra();
      },
    },
  ],
  onwarn(warning, warn) {
    if (["CIRCULAR_DEPENDENCY", "THIS_IS_UNDEFINED", "INVALID_ANNOTATION"].includes(warning.code)) return;
    warn(warning);
  },
});

export default [
  page("ag-ui", "test/ag-ui/main.ts", "test/ag-ui/index.html"),
  page("mcp-host", "test/mcp-host/main.ts", "test/mcp-host/index.html", () => copyFileSync("dist/mcp-app.html", "harness-dist/mcp-app.html")),
];
