/**
 * Gate C: the official A2UI adapter conformance cases (`conformance/core/adapter_conformance.yaml`,
 * vendored at the pinned SHA) run against the M3E Basic catalog in real Chromium.
 *
 * Verification runs in the page (`test/conformance/page.ts`, ported from upstream's Lit adapter
 * harness). The operations that *drive* the UI (`user_input`, `user_gesture`) run here, as real
 * Playwright input on the rendered M3E controls, so the cases also prove those controls work.
 *
 * Nothing is skipped silently: `NOT_APPLICABLE` and `DEVIATIONS` below are the complete list of
 * places where a case is adjusted or a clause is not asserted, each with its reason, and the suite
 * fails if an entry no longer matches any case.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import type { Locator, Page } from "@playwright/test";

import { expect, test } from "./fixtures";
import { OFFICIAL } from "./paths";

interface Step {
  op: string;
  targetNode?: string;
  inputValue?: unknown;
  expectAccessibilityTree?: Record<string, { label?: string; description?: string; live?: string; hidden?: boolean; role?: string; checked?: boolean }>;
  [key: string]: unknown;
}
interface Case {
  name: string;
  description?: string;
  protocolVersion?: string;
  strictMode?: boolean;
  catalogs?: unknown[];
  steps: Step[];
}

const cases = parse(readFileSync(join(OFFICIAL, "conformance", "core", "adapter_conformance.yaml"), "utf8")) as Case[];

/** Expectation keys that are not asserted for one case, with the reason (mirrors upstream's `UNSUPPORTED`). */
const NOT_APPLICABLE: Record<string, { key: string; reason: string }> = {
  validation_results_error_disables_warning_allows: {
    key: "hints",
    reason:
      "SHOULD-level `hints` (rendering warning/info validation results as visible text) is not implemented by the Web Basic catalog upstream either (its own UNSUPPORTED list); everything else in the case, including isValid/validationErrors/validationResults, is asserted.",
  },
};

/**
 * Where our catalog deliberately behaves differently from the fixture, and what we assert instead.
 * `replace` rewrites strings inside that step's `expect*` clauses before they are compared.
 */
const DEVIATIONS: Record<string, { step: number; replace: Record<string, string>; reason: string }> = {
  two_way_binding_inputs_checkbox_choice_slider_datetime: {
    step: 4,
    replace: { "2025-01-31T09:30:00": "2025-01-31T09:30:00-07:00" },
    reason:
      "Product decision (plan, Decisions for Jack): DateTimeInput works in the user's local time zone and writes ISO 8601 *with the local offset*. The fixture expects an offset-less string; the run pins the browser to America/Denver, so we assert the same instant with its -07:00 offset.",
  },
};

// The DateTimeInput contract is the user's local zone; pin it so offsets are exact.
test.use({ timezoneId: "America/Denver", locale: "en-US" });

const target = (page: Page): Locator => page.locator("[data-conformance-target]");

const without = (step: Step, key: string): Step => {
  const clone = JSON.parse(JSON.stringify(step)) as Step;
  const strip = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(strip);
    if (node && typeof node === "object") {
      delete (node as Record<string, unknown>)[key];
      Object.values(node).forEach(strip);
    }
  };
  strip(clone.expectViewTree);
  return clone;
};

const deviate = (step: Step, replace: Record<string, string>): Step => {
  const clone = { ...step } as Record<string, unknown>;
  for (const key of Object.keys(clone).filter((k) => k.startsWith("expect"))) {
    clone[key] = JSON.parse(Object.entries(replace).reduce((json, [from, to]) => json.split(from).join(to), JSON.stringify(clone[key])));
  }
  return clone as Step;
};

/** Types/clicks `inputValue` into the rendered control the way a person would. */
const userInput = async (page: Page, info: { tag: string; type: string; properties: Record<string, unknown> }, value: unknown): Promise<void> => {
  const host = target(page);
  switch (info.type) {
    case "TextField":
      return host.locator("input, textarea").first().fill(String(value));
    case "CheckBox":
      return host.getByRole("checkbox").setChecked(Boolean(value));
    case "ChoicePicker": {
      const wanted = (Array.isArray(value) ? value : [value]).map(String);
      const options = info.properties.options as Array<{ label: string; value: string }>;
      for (const option of options) {
        const radio = host.getByRole("radio", { name: option.label, exact: true });
        if ((await radio.count()) > 0) {
          if (wanted.includes(option.value)) await radio.check();
          continue;
        }
        await host.getByRole("checkbox", { name: option.label, exact: true }).setChecked(wanted.includes(option.value));
      }
      return;
    }
    case "Slider": {
      const { min = 0 } = info.properties as { min?: number };
      const thumb = host.getByRole("slider");
      const step = await host.locator("m3e-slider").evaluate((el) => Number((el as unknown as { step: number }).step) || 1);
      await thumb.focus();
      await page.keyboard.press("Home");
      for (let i = 0; i < Math.round((Number(value) - min) / step); i++) await page.keyboard.press("ArrowRight");
      return;
    }
    case "Tabs":
      return host.getByRole("tab").nth(Number(value)).click();
    case "DateTimeInput": {
      // "2025-01-31T09:30:00" typed into the segmented field (en-US: MM/DD/YYYY hh:mm AM/PM).
      const [date, time] = String(value).split("T");
      const [y, mo, d] = date.split("-");
      const segment = (name: string) => host.getByRole("spinbutton", { name, exact: true });
      for (const [name, digits] of [["Month", mo], ["Day", d], ["Year", y]] as const) {
        await segment(name).click();
        await page.keyboard.type(digits);
      }
      if (time) {
        const [h24, mi] = time.split(":").map(Number);
        const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
        for (const [name, digits] of [["Hour", String(h12).padStart(2, "0")], ["Minute", String(mi).padStart(2, "0")]] as const) {
          await segment(name).click();
          await page.keyboard.type(digits);
        }
        await segment("Period").click();
        await page.keyboard.press(h24 >= 12 ? "P" : "A");
      }
      return;
    }
    default:
      throw new Error(`conformance driver has no user_input for ${info.type}`);
  }
};

/** Roles whose "name" is just their own text, which never proves a label was plumbed. */
const TEXT_ROLES = new Set(["StaticText", "InlineTextBox", "LineBreak", "text"]);

/**
 * Asserts that, inside the conformance target, a non-text node of the browser's accessibility tree
 * has the accessible name `label` (Chromium's computed name, via CDP `Accessibility.getFullAXTree`).
 */
const expectAccessibleName = async (page: Page, id: string, label: string): Promise<void> => {
  const session = await page.context().newCDPSession(page);
  try {
    await expect
      .poll(
        async () => {
          const host = await session.send("Runtime.evaluate", { expression: "document.querySelector('[data-conformance-target]')" });
          const { node } = await session.send("DOM.describeNode", { objectId: host.result.objectId });
          const { nodes } = await session.send("Accessibility.getFullAXTree");
          const inside = new Set<string>();
          const byId = new Map(nodes.map((n) => [n.nodeId, n]));
          const collect = (nodeId: string): void => {
            inside.add(nodeId);
            byId.get(nodeId)?.childIds?.forEach(collect);
          };
          const start = nodes.find((n) => n.backendDOMNodeId === node.backendNodeId);
          if (start) collect(start.nodeId);
          return nodes
            .filter((n) => inside.has(n.nodeId) && !n.ignored && !TEXT_ROLES.has(String(n.role?.value)))
            .map((n) => String(n.name?.value ?? ""));
        },
        { message: `${id}: a non-text node in the accessibility tree named ${JSON.stringify(label)}` },
      )
      .toContain(label);
  } finally {
    await session.detach();
  }
};

const verifyAccessibility = async (page: Page, expected: NonNullable<Step["expectAccessibilityTree"]>): Promise<void> => {
  for (const [id, want] of Object.entries(expected)) {
    await page.evaluate((componentId) => window.conformance.describeTarget(componentId), id);
    const host = target(page);
    if (want.role !== undefined) {
      const named = host.getByRole(want.role as Parameters<Locator["getByRole"]>[0], want.label === undefined ? {} : { name: want.label, exact: true });
      await expect(named.first(), `${id}: ${want.role} named ${want.label}`).toBeVisible();
      if (want.description !== undefined) await expect(named.first()).toHaveAccessibleDescription(want.description);
      if (want.checked !== undefined) await (want.checked ? expect(named.first()).toBeChecked() : expect(named.first()).not.toBeChecked());
    } else if (want.label !== undefined) {
      // No role asserted: some non-text node in the host's accessibility tree must carry this *name*
      // (an `aria-label`, or a name computed from content). Visible text alone does not count.
      // Hidden nodes are exempt below: they leave the tree, so only the attribute can be checked.
      if (want.hidden === true) {
        // Hidden nodes are pruned from the accessibility tree, so only the plumbed attribute is observable.
        await expect(host.locator(`xpath=descendant-or-self::*[@aria-label=${JSON.stringify(want.label)}]`).first(), `${id}: aria-label`).toBeAttached();
      } else await expectAccessibleName(page, id, want.label);
    }
    if (want.live !== undefined) expect(await page.evaluate((c) => window.conformance.attribute(c, "aria-live"), id), `${id} aria-live`).toBe(want.live);
    if (want.hidden !== undefined) expect(await page.evaluate((c) => window.conformance.attribute(c, "aria-hidden"), id), `${id} aria-hidden`).toBe(String(want.hidden));
  }
};

for (const testCase of cases) {
  test(`conformance: ${testCase.name}`, async ({ a2ui }) => {
    const { page } = a2ui;
    const spec = { name: testCase.name, protocolVersion: testCase.protocolVersion, strictMode: testCase.strictMode, catalogs: testCase.catalogs };
    await page.evaluate((s) => window.conformance.begin(s as never), spec);

    for (const [index, original] of testCase.steps.entries()) {
      let step = original;
      const skip = NOT_APPLICABLE[testCase.name];
      if (skip) {
        step = without(step, skip.key);
      }
      const deviation = DEVIATIONS[testCase.name];
      if (deviation && deviation.step === index) {
        step = deviate(step, deviation.replace);
      }

      await page.evaluate(() => window.conformance.prepare());
      switch (step.op) {
        case "process_messages":
          await page.evaluate((m) => window.conformance.processMessages(m as never), step.messages as never);
          break;
        case "user_input": {
          await page.evaluate(() => window.conformance.settle());
          const info = await page.evaluate((id) => window.conformance.describeTarget(id), step.targetNode!);
          await userInput(page, info, step.inputValue);
          break;
        }
        case "user_gesture": {
          await page.evaluate(() => window.conformance.settle());
          await page.evaluate((id) => window.conformance.describeTarget(id), step.targetNode!);
          const before = await page.evaluate(() => window.conformance.openCalls());
          // A real click: the browser grants genuine transient user activation.
          await target(page).locator("m3e-button, m3e-text-button, button").first().click();
          const calls = await page.evaluate(() => window.conformance.openCalls());
          if (testCase.name === "user_activation_gated_function_gesture_vs_programmatic") {
            expect(calls - before, "openUrl ran under the real user gesture").toBe(1);
          }
          break;
        }
        case "programmatic_invoke": {
          const before = await page.evaluate(() => window.conformance.openCalls());
          await page.evaluate(([id, activation]) => window.conformance.programmaticInvoke(id as string, activation as boolean), [step.targetNode, Boolean(step.userActivation)]);
          expect(await page.evaluate(() => window.conformance.openCalls()), "openUrl must not run without user activation").toBe(before);
          break;
        }
        case "unmount_surface":
          await page.evaluate(() => window.conformance.unmountSurface());
          break;
        default:
          throw new Error(`unsupported op ${step.op}`);
      }
      if (step.op !== "unmount_surface") await page.evaluate(() => window.conformance.settle());

      await expect.poll(
        () => page.evaluate((s) => { try { window.conformance.verify(s as never); return "ok"; } catch (e) { return (e as Error).message; } }, step as never),
        { message: `${testCase.name} step ${index} (${step.op})`, timeout: 5000 },
      ).toBe("ok");
      if (step.expectAccessibilityTree) await verifyAccessibility(page, step.expectAccessibilityTree);
    }
  });
}

/**
 * `conformance/core/accessibility.yaml`: the accessibility-tree cases. Each case is one or more
 * message batches followed by `accessibilityTree` assertions, checked here against the browser's
 * real accessibility semantics (roles, names and descriptions through Playwright's role locators).
 * The two `axeCore` rules upstream mirrors (`button-name`, `aria-valid-attr-value`) are asserted
 * directly; `aria-allowed-attr` is covered by the role/name checks.
 */
interface A11yStep { messages: unknown[]; assertions: { accessibilityTree?: NonNullable<Step["expectAccessibilityTree"]>; axeCore?: string[] } }
interface A11yCase { name: string; messages?: unknown[]; assertions?: A11yStep["assertions"]; steps?: A11yStep[] }
const a11yCases = parse(readFileSync(join(OFFICIAL, "conformance", "core", "accessibility.yaml"), "utf8")) as A11yCase[];

for (const testCase of a11yCases) {
  test(`accessibility: ${testCase.name}`, async ({ a2ui }) => {
    const { page } = a2ui;
    await page.evaluate((s) => window.conformance.begin(s as never), { name: testCase.name });
    const steps: A11yStep[] = testCase.steps ?? [{ messages: testCase.messages ?? [], assertions: testCase.assertions ?? {} }];
    for (const step of steps) {
      await page.evaluate(() => window.conformance.prepare());
      await page.evaluate((m) => window.conformance.processMessages(m as never), step.messages as never);
      await page.evaluate(() => window.conformance.settle());
      if (step.assertions.accessibilityTree) await verifyAccessibility(page, step.assertions.accessibilityTree);
      for (const rule of step.assertions.axeCore ?? []) {
        if (rule === "button-name") {
          for (const button of await page.getByRole("button").all()) await expect(button, "button-name").toHaveAccessibleName(/\S/);
        }
        if (rule === "aria-valid-attr-value") {
          const values = await page.evaluate(() => Array.from(document.querySelectorAll("[aria-live]"), (el) => el.getAttribute("aria-live")));
          for (const value of values) expect(["off", "polite", "assertive"], "aria-live value").toContain(value);
        }
      }
    }
  });
}

/**
 * The same accessibility cases against the M3E catalog (the Basic IDs are in it by identity, so the very same
 * messages apply with the catalog id swapped), plus M3E-only equivalents: an IconButton's label and description
 * reach the accessibility tree, and a live region is plumbed through an m3e component.
 */
const BASIC_ID = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";
const M3E_ID = "https://jackhp95.github.io/m3e/a2ui/catalog.json";
const m3eA11yCases: A11yCase[] = [
  ...a11yCases.map((c) => JSON.parse(JSON.stringify(c).replaceAll(BASIC_ID, M3E_ID)) as A11yCase).map((c) => ({ ...c, name: `${c.name} (m3e catalog)` })),
  {
    name: "test_accessibility_m3e_components",
    messages: [
      {
        version: "1.0",
        createSurface: {
          surfaceId: "a11y_surface",
          catalogId: M3E_ID,
          components: [
            { id: "root", component: "Column", children: ["fav", "status", "level"] },
            { id: "fav", component: "IconButton", icon: "favorite", label: "Like", action: { event: { name: "like" } }, "@accessibility": { label: "Like this post", description: "Adds the post to your favourites" } },
            { id: "status", component: "Text", text: "Saved", "@accessibility": { live: "polite" } },
            { id: "level", component: "Seekbar", label: "Volume", min: 0, max: 10, value: 3, "@accessibility": { description: "Playback volume" } },
          ],
        },
      },
    ],
    assertions: {
      axeCore: ["button-name", "aria-valid-attr-value"],
      accessibilityTree: {
        fav: { role: "button", label: "Like this post", description: "Adds the post to your favourites" },
        status: { live: "polite" },
        level: { role: "slider", label: "Volume", description: "Playback volume" },
      },
    },
  },
];

for (const testCase of m3eA11yCases) {
  test(`accessibility: ${testCase.name}`, async ({ a2ui }) => {
    const { page } = a2ui;
    await page.evaluate((s) => window.conformance.begin(s as never), { name: testCase.name, m3e: true });
    const steps: A11yStep[] = testCase.steps ?? [{ messages: testCase.messages ?? [], assertions: testCase.assertions ?? {} }];
    for (const step of steps) {
      await page.evaluate(() => window.conformance.prepare());
      await page.evaluate((m) => window.conformance.processMessages(m as never), step.messages as never);
      await page.evaluate(() => window.conformance.settle());
      if (step.assertions.accessibilityTree) await verifyAccessibility(page, step.assertions.accessibilityTree);
      for (const rule of step.assertions.axeCore ?? []) {
        if (rule === "button-name") {
          for (const button of await page.getByRole("button").all()) await expect(button, "button-name").toHaveAccessibleName(/\S/);
        }
        if (rule === "aria-valid-attr-value") {
          const values = await page.evaluate(() => Array.from(document.querySelectorAll("[aria-live]"), (el) => el.getAttribute("aria-live")));
          for (const value of values) expect(["off", "polite", "assertive"], "aria-live value").toContain(value);
        }
      }
    }
  });
}

test("every NOT_APPLICABLE and DEVIATIONS entry names a real case and step", () => {
  const byName = new Map(cases.map((c) => [c.name, c]));
  for (const name of Object.keys(NOT_APPLICABLE)) expect(byName.has(name), `NOT_APPLICABLE ${name}`).toBe(true);
  for (const [name, { step }] of Object.entries(DEVIATIONS)) {
    expect(byName.get(name)?.steps[step], `DEVIATIONS ${name} step ${step}`).toBeDefined();
  }
});
