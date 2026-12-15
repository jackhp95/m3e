/**
 * `prefers-reduced-motion: reduce` is honoured: with the media feature emulated, no animation or transition is
 * running (infinite ones included) on any example surface once it has settled, and with it off the loading
 * surfaces do animate (so the test can fail: it is not vacuous).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { revealAll } from "../harness/expect-rendered";
import { expect, test, type A2ui, type A2uiMessage } from "./fixtures";
import { OFFICIAL, PACKAGE_ROOT } from "./paths";

const sets: Array<{ set: string; dir: string }> = [
  { set: "official", dir: join(OFFICIAL, "catalogs", "basic", "v1", "examples") },
  { set: "m3e", dir: join(PACKAGE_ROOT, "test", "fixtures", "m3e") },
];

/** Animations running anywhere in the document, shadow trees included (name and target for the failure message). */
const running = (a2ui: A2ui) =>
  a2ui.page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    await frame();
    return document
      .getAnimations()
      .filter((a) => a.playState === "running")
      .map((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
        const name = (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.id;
        const duration = a.effect?.getComputedTiming().duration;
        return `${target?.tagName.toLowerCase() ?? "?"}${target?.className && typeof target.className === "string" ? "." + target.className : ""} ${name} (${String(duration)}ms)`;
      });
  });

test.describe("reduced motion", () => {
  test.describe("emulated", () => {
    test.use({ reducedMotion: "reduce" });
    for (const { set, dir } of sets) {
      for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
        test(`${set}/${file.replace(/\.json$/, "")}: nothing is animating`, async ({ a2ui }) => {
          const { messages } = JSON.parse(readFileSync(join(dir, file), "utf8")) as { messages: A2uiMessage[] };
          await a2ui.process(messages);
          await a2ui.settled();
          const found = new Set<string>();
          await revealAll(a2ui, async () => {
            for (const line of await running(a2ui)) found.add(line);
          });
          expect([...found]).toEqual([]);
        });
      }
    }
  });

  test.describe("not emulated", () => {
    test.use({ reducedMotion: "no-preference" });
    for (const file of ["Skeleton", "Snackbar"]) {
      test(`m3e/${file} does animate without the preference`, async ({ a2ui }) => {
        const { messages } = JSON.parse(readFileSync(join(PACKAGE_ROOT, "test", "fixtures", "m3e", `${file}.json`), "utf8")) as { messages: A2uiMessage[] };
        await a2ui.process(messages);
        await a2ui.settled();
        await expect.poll(async () => (await running(a2ui)).length, { message: `${file} has a running animation` }).toBeGreaterThan(0);
      });
    }
  });
});
