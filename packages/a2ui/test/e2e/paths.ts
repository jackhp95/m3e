import { join } from "node:path";

/** Playwright runs from the package root (`npm test -w @m3e/a2ui`). */
export const PACKAGE_ROOT = process.cwd();
export const OFFICIAL = join(PACKAGE_ROOT, "test", "fixtures", "official");
export const MAPPING = join(PACKAGE_ROOT, "mapping.json");
