import { expect, test } from "./fixtures";

test("renders a Card with Text and a Button", async ({ a2ui }) => {
  await a2ui.process([
    {
      version: "1.0",
      createSurface: {
        surfaceId: "s",
        catalogId: "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json",
        components: [
          { id: "root", component: "Card", child: "col" },
          { id: "col", component: "Column", children: ["t", "b"] },
          { id: "t", component: "Text", text: "## Hello" },
          { id: "bt", component: "Text", text: "Go" },
          { id: "b", component: "Button", child: "bt", variant: "primary", action: { event: { name: "go" } } },
        ],
      },
    },
  ]);
  await a2ui.settled();
  console.log(await a2ui.renderedTags());
  await a2ui.page.screenshot({ path: "test-results/smoke.png" });
  expect(await a2ui.renderedTags()).toContain("m3e-a2ui-card");
});
