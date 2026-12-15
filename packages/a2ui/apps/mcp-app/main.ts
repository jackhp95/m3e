/**
 * Entry of the self-contained MCP App (`dist/mcp-app.html`): the Basic-ID M3E catalog, `<a2ui-surface>`,
 * and the MCP Apps bridge, all in one page. To serve another catalog, copy this file, pass `catalogs`
 * to `bridgeMcpApp`, and bundle it the same way (see `rollup.mcp-app.config.js`).
 */
import "@a2ui/lit";
import "@m3e/web/theme";
import { App } from "@modelcontextprotocol/ext-apps";

import { bridgeMcpApp, type McpAppLike } from "../../src/mcp-apps/index";

const theme = document.createElement("m3e-theme") as HTMLElement & { scheme: "light" | "dark" | "auto" };
const host = document.createElement("main");
theme.append(host);
document.body.append(theme);

const app = new App({ name: "m3e-a2ui", version: "1.0.0" }, {}, { autoResize: true });

/** Follows the MCP host's light/dark choice; falls back to the user's system setting. */
const followHostScheme = (context: { theme?: string } | undefined): void => {
  theme.scheme = context?.theme === "dark" || context?.theme === "light" ? context.theme : "auto";
};

// The bridge must be in place before `connect()`, or the first tool-result can be missed.
bridgeMcpApp(app as unknown as McpAppLike, {
  host,
  onError: (error) => console.error(`[m3e-a2ui] ${error}`),
});
app.onhostcontextchanged = followHostScheme;
await app.connect();
followHostScheme(app.getHostContext());
