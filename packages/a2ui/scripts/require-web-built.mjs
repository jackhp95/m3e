// Fails fast, with the fix, when @m3e/web has not been built (its `dist/` and custom-elements
// manifest are build outputs; the lint mapping check, unit tests and the browser harness read them).
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const need = ["@m3e/web/custom-elements.json", "@m3e/web/theme"];

const missing = need.filter((id) => {
  try {
    return !existsSync(require.resolve(id));
  } catch {
    return true;
  }
});

if (missing.length > 0) {
  console.error(
    `@m3e/a2ui needs a built @m3e/web (cannot resolve: ${missing.join(", ")}).\n` +
      "Run, from the repo root:\n  npm run build -w @m3e/web && npm run cem -w @m3e/web",
  );
  process.exit(1);
}
