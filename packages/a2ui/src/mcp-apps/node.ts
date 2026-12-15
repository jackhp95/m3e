/**
 * `@m3e/a2ui/mcp-apps/node`: reads the prebuilt single-file renderer page from the installed package.
 * Node only (uses `node:fs`); everything else in `@m3e/a2ui/mcp-apps/server` is runtime-agnostic.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** Where the self-contained renderer page lives inside the installed package. */
export const MCP_APP_HTML_URL = new URL("../mcp-app.html", import.meta.url);

/** Reads the prebuilt single-file renderer page. */
export const readMcpAppHtml = (): Promise<string> => readFile(fileURLToPath(MCP_APP_HTML_URL), "utf8");
