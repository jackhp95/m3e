/**
 * Agent strings never become code or free-form CSS (A2UI's "no code crosses the wire"): link targets are
 * restricted to safe schemes, style values to plain lengths, and props outside a component's schema never
 * reach the element (`bind` only assigns resolved, schema-validated props).
 */
import { expect, test } from "./fixtures";
import { createM3eSurface } from "./surface";

test.describe("m3e security", () => {
  test("Toc: a javascript: href renders as text, not as a link that runs script", async ({ a2ui }) => {
    await a2ui.process(
      createM3eSurface("sec-toc", [
        {
          id: "root",
          component: "Toc",
          title: "Contents",
          items: [
            { label: "Evil", href: "javascript:window.__pwned=1", depth: 1 },
            { label: "Spaced", href: " java\tscript:window.__pwned=2", depth: 1 },
            { label: "Safe", href: "#intro", depth: 2 },
          ],
        },
      ]),
    );
    await a2ui.settled();
    const page = a2ui.page;
    // (`m3e-toc-item` itself has role=link; the anchors inside are what carry an href.)
    await expect(page.locator("m3e-toc-item a")).toHaveCount(1);
    await expect(page.locator("m3e-toc-item a")).toHaveAttribute("href", "#intro");
    await expect(page.locator("a[href*='script' i]")).toHaveCount(0);
    await page.getByText("Evil", { exact: true }).click();
    await page.getByText("Spaced", { exact: true }).click();
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });

  test("Skeleton: width/height accept only CSS lengths; injected declarations are dropped", async ({ a2ui }) => {
    await a2ui.process(
      createM3eSurface("sec-skel", [
        { id: "root", component: "Column", children: ["bad", "good"] },
        { id: "bad", component: "Skeleton", width: "10px;position:fixed;inset:0;background:red;z-index:99999", height: "1px" },
        { id: "good", component: "Skeleton", width: "120px", height: "2rem" },
      ]),
    );
    await a2ui.settled();
    const skeletons = a2ui.page.locator("m3e-skeleton");
    await expect(skeletons).toHaveCount(2);
    expect(await skeletons.nth(0).evaluate((el) => getComputedStyle(el).position)).not.toBe("fixed");
    expect(await skeletons.nth(0).getAttribute("style")).toBe("height:1px");
    expect(await skeletons.nth(1).getAttribute("style")).toBe("width:120px;height:2rem");
  });

  test("props outside the schema (innerHTML, style, className) are rejected by web_core before rendering", async ({ a2ui }) => {
    const error = await a2ui
      .process(createM3eSurface("sec-extra", [{ id: "root", component: "Badge", text: "7", innerHTML: "<img src=x onerror=window.__pwned=3>", style: "position:fixed", className: "pwned" }]))
      .then(() => "", (e: Error) => e.message);
    expect(error).toMatch(/Unrecognized key\(s\) in object: 'innerHTML', 'style', 'className'/);
    await expect(a2ui.page.locator("m3e-badge")).toHaveCount(0);
    expect(await a2ui.page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });
});
