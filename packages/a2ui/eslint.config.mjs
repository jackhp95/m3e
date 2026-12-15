import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

const nodeGlobals = Object.fromEntries(
  ["process", "console", "URL", "Buffer", "setTimeout", "fetch", "structuredClone"].map((name) => [name, "readonly"]),
);

export default tseslint.config(
  { ignores: ["dist", "harness-dist", "test-results", "playwright-report", "test/fixtures/**"] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  { files: ["**/*.mjs"], languageOptions: { globals: nodeGlobals } },
);
