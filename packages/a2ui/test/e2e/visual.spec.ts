/**
 * Visual baselines: six representative M3E surfaces, light and dark, at default and compact (`-2`) density.
 * Deterministic by construction: fixed viewport, reduced-motion emulation plus `animations: "disabled"`, no
 * network, no time-dependent content, and a wait until nothing is animating before the shot.
 *
 * Baselines are committed under test/e2e/__screenshots__ with no platform suffix: they are rendered by the
 * Chromium that `npx playwright install` provides on the macOS dev machine. A different OS or font stack needs
 * its baselines regenerated (`npx playwright test visual --update-snapshots`) and reviewed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test, type A2uiMessage } from "./fixtures";
import { PACKAGE_ROOT } from "./paths";

const SURFACES = ["Card", "Tabs", "Select", "SegmentedButtons", "TextField", "NavBar"] as const;
const DENSITIES = [{ name: "default", value: 0 }, { name: "compact", value: -2 }] as const;

test.use({ viewport: { width: 640, height: 480 }, reducedMotion: "reduce", colorScheme: "light", deviceScaleFactor: 1 });

for (const surface of SURFACES) {
  for (const scheme of ["light", "dark"] as const) {
    for (const density of DENSITIES) {
      test(`${surface} ${scheme} ${density.name}`, async ({ a2ui }) => {
        const { messages } = JSON.parse(readFileSync(join(PACKAGE_ROOT, "test", "fixtures", "m3e", `${surface}.json`), "utf8")) as { messages: A2uiMessage[] };
        await a2ui.page.evaluate(([s, d]) => window.a2uiHarness.theme({ scheme: s as "light" | "dark", density: d as number }), [scheme, density.value] as const);
        await a2ui.process(messages);
        await a2ui.settled();
        await a2ui.page.evaluate(async () => {
          await document.fonts.ready;
          const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
          for (let quiet = 0; quiet < 3; ) {
            await frame();
            quiet = document.getAnimations().some((a) => a.playState === "running") ? 0 : quiet + 1;
          }
        });
        await expect(a2ui.page.locator("#host")).toHaveScreenshot(`${surface}-${scheme}-${density.name}.png`, { animations: "disabled", caret: "hide" });
      });
    }
  }
}
