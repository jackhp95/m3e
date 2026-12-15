/**
 * Transport e2e: AG-UI (a real `@ag-ui/client` agent replaying a recorded run) and MCP Apps (the real
 * `dist/mcp-app.html` in a sandboxed iframe under an ext-apps `AppBridge` host). No network.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { PACKAGE_ROOT } from "./paths";
import { BASIC, type Spec } from "./surface";

const recorded = JSON.parse(readFileSync(join(PACKAGE_ROOT, "test", "fixtures", "ag-ui", "interactive-button.events.json"), "utf8")) as Record<string, unknown>[];
const quietRun = [
  { type: "RUN_STARTED", threadId: "t", runId: "r" },
  { type: "RUN_FINISHED", threadId: "t", runId: "r" },
];

const watch = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
};

test.describe("AG-UI", () => {
  test("renders a recorded run, then reports the click as the next run's forwardedProps", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/ag-ui.html");
    await page.waitForFunction(() => window.agUiReady === true);
    await page.evaluate((script) => {
      window.agUiHarness.start(script as never);
      return window.agUiHarness.run();
    }, [recorded, quietRun]);

    const button = page.getByRole("button", { name: "Click Me" });
    await expect(button).toBeVisible();
    await expect(page.getByText("Click the button below")).toBeVisible();
    expect(await page.evaluate(() => window.agUiHarness.surfaceIds())).toEqual(["gallery-interactive-button"]);

    await button.click();
    await expect.poll(() => page.evaluate(() => window.agUiHarness.forwardedProps().length)).toBe(2);
    const [first, second] = (await page.evaluate(() => window.agUiHarness.forwardedProps())) as { a2uiRendererCapabilities: { "1.0": { supportedCatalogIds: string[] } }; a2uiAction: { userAction: unknown } }[];
    expect(first.a2uiRendererCapabilities["1.0"].supportedCatalogIds).toContain(BASIC);
    expect(second.a2uiAction.userAction).toMatchObject({
      name: "button_clicked",
      surfaceId: "gallery-interactive-button",
      sourceComponentId: "action_button",
      context: {},
    });
    expect(errors).toEqual([]);
  });
});

test.describe("MCP Apps", () => {
  const components: Spec[] = [
    { id: "root", component: "Column", children: ["count", "inc"] },
    { id: "count", component: "Text", text: { "@path": "/count" } },
    { id: "inc", component: "Button", child: "inc_label", action: { event: { name: "increase_counter", context: { step: 2 } } } },
    { id: "inc_label", component: "Text", text: "Increase" },
  ];
  const payloads = {
    initial: [{ version: "1.0", createSurface: { surfaceId: "counter", catalogId: BASIC, components, dataModel: { count: "0" } } }],
    update: [{ version: "1.0", updateDataModel: { surfaceId: "counter", path: "/count", value: "2" } }],
  };

  test("the host loads the ui:// page, the app renders the tool result, a click calls the server tool and the reply updates the surface", async ({ page }) => {
    const errors = watch(page);
    await page.goto("/mcp-host.html");
    await page.waitForFunction(() => window.mcpHostReady === true);
    await page.evaluate(
      (p) => window.mcpHostHarness.start({ initial: p.initial, update: () => p.update } as never),
      payloads,
    );

    const app = page.frameLocator("iframe[title=mcp-app]");
    await expect(app.getByText("0", { exact: true })).toBeVisible({ timeout: 20_000 });
    await app.getByRole("button", { name: "Increase" }).click();
    await expect(app.getByText("2", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => window.mcpHostHarness.toolCalls())).toEqual([{ step: 2 }]);
    expect(await page.evaluate(() => window.mcpHostHarness.resourceReads())).toHaveLength(1);
    await page.evaluate(() => window.mcpHostHarness.stop());
    expect(errors).toEqual([]);
  });
});
