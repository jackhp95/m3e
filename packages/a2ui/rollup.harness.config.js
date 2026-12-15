import { copyFileSync, mkdirSync } from "node:fs";
import commonjs from "@rollup/plugin-commonjs";
import resolve from "@rollup/plugin-node-resolve";
import typescript from "@rollup/plugin-typescript";

/** Bundles the browser test harness (the real catalog + a2ui-surface + m3e) into `harness-dist/`. */
const copyHtml = () => ({
  name: "copy-html",
  writeBundle() {
    mkdirSync("harness-dist", { recursive: true });
    copyFileSync("test/harness/index.html", "harness-dist/index.html");
  },
});

/** web_core imports its v0.8 JSON schemas; this avoids adding @rollup/plugin-json for one test bundle. */
const json = () => ({
  name: "json",
  transform(code, id) {
    return id.endsWith(".json") ? { code: `export default ${code};`, map: null } : null;
  },
});

export default {
  input: "test/harness/main.ts",
  output: { dir: "harness-dist", format: "esm", entryFileNames: "main.js", inlineDynamicImports: true },
  plugins: [json(), resolve({ browser: true }), commonjs(), typescript({ tsconfig: "./tsconfig.harness.json", noEmitOnError: true }), copyHtml()],
  onwarn(warning, warn) {
    if (warning.code === "CIRCULAR_DEPENDENCY" || warning.code === "THIS_IS_UNDEFINED") return;
    warn(warning);
  },
};
