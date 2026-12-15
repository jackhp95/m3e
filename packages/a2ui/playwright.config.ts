/// <reference types="node" />

import { createHash } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/**
 * Every worktree gets its own port (a hash of its path), so two checkouts never share a server.
 * `A2UI_E2E_PORT` overrides it.
 */
const port = Number(process.env.A2UI_E2E_PORT ?? 20000 + (createHash("sha256").update(process.cwd()).digest().readUInt16BE(0) % 20000));
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./test/e2e",
  outputDir: "./test-results/playwright",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 4,
  timeout: 30_000,
  reporter: "list",
  // Baselines carry no platform suffix (see test/e2e/visual.spec.ts); they are committed and reviewed.
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFileName}/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0 } },
  use: {
    baseURL,
    navigationTimeout: 30_000,
    ...devices["Desktop Chrome"],
    launchOptions: {
      // Backstop: nothing but loopback may resolve. Routes fulfil everything else before DNS.
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"],
    },
  },
  projects: [{ name: "chromium" }],
  webServer: {
    command: `npm run build:e2e && node scripts/serve-harness.mjs ${port}`,
    url: `${baseURL}/index.html`,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: "ignore",
  },
});
