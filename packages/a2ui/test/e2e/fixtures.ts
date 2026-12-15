import { expect, test as base, type Page } from "@playwright/test";

/** The deterministic 1×1 PNG every external image is answered with (no test touches the network). */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

const LOOPBACK = new Set(["127.0.0.1", "localhost"]);

export type A2uiMessage = Record<string, unknown>;

export interface A2ui {
  readonly page: Page;
  /** `console.error` and uncaught page errors. */
  readonly errors: string[];
  /** `console.warn` text (web_core warns when a catalog entry is missing). */
  readonly warnings: string[];
  /** URLs the page tried to load from outside loopback; each was answered locally. */
  readonly externalRequests: string[];
  process(messages: A2uiMessage[]): Promise<void>;
  /** Outbound agent-bound messages since the last `clearOutbound`. */
  outbound(): Promise<Record<string, unknown>[]>;
  clearOutbound(): Promise<void>;
  dataModel(surfaceId: string): Promise<unknown>;
  renderedTags(): Promise<string[]>;
  /** Resolves once every rendered Lit element has finished updating and Markdown has landed. */
  settled(): Promise<void>;
}

/**
 * The shared `test`: every spec gets a page on the harness with a network guard (anything outside
 * loopback is answered locally and recorded; DNS is also blocked in the launch args) and fails on
 * console errors or uncaught exceptions.
 */
export const test = base.extend<{ a2ui: A2ui }>({
  a2ui: async ({ page, context }, use) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const externalRequests: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
      if (message.type() === "warning") warnings.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));

    await context.route(
      (url) => !LOOPBACK.has(url.hostname),
      (route) => {
        externalRequests.push(route.request().url());
        const type = route.request().resourceType();
        return type === "image"
          ? route.fulfill({ status: 200, contentType: "image/png", body: PIXEL })
          : route.fulfill({ status: 204, body: "" });
      },
    );

    await page.goto("/index.html");
    await page.waitForFunction(() => window.a2uiReady === true);
    await page.evaluate(() => window.a2uiHarness.start());

    const api: A2ui = {
      page,
      errors,
      warnings,
      externalRequests,
      process: (messages) => page.evaluate((m) => window.a2uiHarness.process(m), messages),
      outbound: () => page.evaluate(() => window.a2uiHarness.outbound()),
      clearOutbound: () => page.evaluate(() => window.a2uiHarness.clearOutbound()),
      dataModel: (surfaceId) => page.evaluate((id) => window.a2uiHarness.dataModel(id), surfaceId),
      renderedTags: () => page.evaluate(() => window.a2uiHarness.renderedTags()),
      settled: async () => {
        await page.waitForFunction(async () => {
          const els = Array.from(document.querySelectorAll("*")) as Array<Element & { updateComplete?: Promise<unknown> }>;
          await Promise.all(els.map((el) => el.updateComplete));
          return document.querySelector(".no-markdown-renderer") === null;
        });
      },
    };
    await use(api);
    expect(errors, "console errors / uncaught exceptions").toEqual([]);
  },
});

export { expect };
