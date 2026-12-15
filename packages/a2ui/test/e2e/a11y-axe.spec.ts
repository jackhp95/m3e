/**
 * Accessibility gate: axe-core (`@axe-core/playwright`) finds no serious or critical violation on any example
 * surface, in real Chromium under `<m3e-theme>`, in light and in dark. "Any example surface" is the 43 official
 * Basic examples, the 77 M3E-catalog fixtures and the mixed-catalog surface. Tabs are selected and modals opened
 * (`revealAll`), and axe runs in each state. Rules are never switched off wholesale: `DISABLED` below is the
 * complete list of exceptions, each limited to a selector and carrying its reason (it is empty unless a rule has
 * a justified exception).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";

import { revealAll } from "../harness/expect-rendered";
import { expect, test, type A2ui, type A2uiMessage } from "./fixtures";
import { OFFICIAL, PACKAGE_ROOT } from "./paths";

interface Exception {
  /** axe rule id. */
  readonly rule: string;
  /** CSS selector the exception is limited to: a violating node is ignored only if it matches. */
  readonly selector: string;
  /** One line: why this is not a defect of the catalog. */
  readonly reason: string;
}

/** The complete list of axe exceptions. Each is scoped to a selector; nothing is disabled globally. */
const DISABLED: readonly Exception[] = [
  {
    rule: "label-content-name-mismatch",
    selector: "m3e-icon-button, m3e-fab",
    reason: "The only 'visible text' is the Material Symbols ligature inside an aria-hidden <m3e-icon>, which the icon font draws as a glyph, not words; the aria-label is the name.",
  },
  {
    rule: "aria-required-children",
    selector: "m3e-carousel, m3e-carousel-grid",
    reason: "@m3e/web draws role=grid hosts whose items are role=gridcell with no row between them and rewrites those roles itself on every update; a catalog wrapper cannot repair it (needs a fix in @m3e/web).",
  },
];

const sets: Array<{ set: string; dir: string }> = [
  { set: "official", dir: join(OFFICIAL, "catalogs", "basic", "v1", "examples") },
  { set: "m3e", dir: join(PACKAGE_ROOT, "test", "fixtures", "m3e") },
  { set: "mixed", dir: join(PACKAGE_ROOT, "test", "fixtures", "mixed") },
];

/**
 * Contrast is judged on the settled colours, not mid-transition: wait until three consecutive frames have
 * no finite animation or transition running (m3e fades labels in when elements upgrade, after `settled()`).
 */
const animationsDone = (a2ui: A2ui) =>
  a2ui.page.evaluate(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (let quiet = 0; quiet < 3; ) {
      await frame();
      const running = document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity);
      quiet = running.length === 0 ? quiet + 1 : 0;
    }
  });

const scan = async (a2ui: A2ui): Promise<string[]> => {
  await animationsDone(a2ui);
  const builder = new AxeBuilder({ page: a2ui.page }).include("#host").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]);
  const results = await builder.analyze();
  const lines: string[] = [];
  for (const v of results.violations.filter((x) => x.impact === "serious" || x.impact === "critical")) {
    const exempt = DISABLED.filter((d) => d.rule === v.id).map((d) => d.selector);
    for (const n of v.nodes) {
      // Exceptions only ever apply to light-DOM nodes (a single-part target).
      const skip =
        n.target.length === 1 &&
        (await a2ui.page.evaluate(([target, selectors]) => selectors.some((s) => document.querySelector(target as string)?.matches(s)), [n.target[0], exempt] as [unknown, string[]]));
      if (!skip) lines.push(`${v.impact} ${v.id}: ${v.help} @ ${n.target.join(" >> ")}\n    ${n.html.replace(/\s+/g, " ").slice(0, 160)}`);
    }
  }
  return lines;
};

// Colours are judged settled, not mid-fade: m3e fades some labels in, which this emulation turns off
// (reduced motion has its own test, test/e2e/a11y-motion.spec.ts).
test.use({ reducedMotion: "reduce" });

test.describe("axe: no serious or critical violations", () => {
  for (const { set, dir } of sets) {
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
      for (const scheme of ["light", "dark"] as const) {
        test(`${set}/${file.replace(/\.json$/, "")} (${scheme})`, async ({ a2ui }) => {
          const { messages } = JSON.parse(readFileSync(join(dir, file), "utf8")) as { messages: A2uiMessage[] };
          await a2ui.page.evaluate((s) => window.a2uiHarness.theme({ scheme: s }), scheme);
          await a2ui.process(messages);
          await a2ui.settled();
          const found = new Set<string>();
          await revealAll(a2ui, async () => {
            for (const violation of await scan(a2ui)) found.add(violation);
          });
          expect([...found], `${scheme} theme`).toEqual([]);
        });
      }
    }
  }
});
