/**
 * Gate B (interaction), part 1: each input component driven with real keyboard and pointer input.
 * After the input the data model is asserted; after the click on Submit, the exact outbound action.
 */
import { expect, test } from "./fixtures";
import { createSurface, expectAction, submit } from "./surface";

test.describe("TextField", () => {
  const components = [
    { id: "root", component: "Column", children: ["short", "long", "num", "secret", "submit"] },
    { id: "short", component: "TextField", label: "Name", value: { "@path": "/name" } },
    { id: "long", component: "TextField", label: "Bio", variant: "longText", value: { "@path": "/bio" } },
    { id: "num", component: "TextField", label: "Age", variant: "number", value: { "@path": "/age" } },
    { id: "secret", component: "TextField", label: "Password", variant: "obscured", value: { "@path": "/pw" } },
    ...submit({ name: { "@path": "/name" }, bio: { "@path": "/bio" }, age: { "@path": "/age" }, pw: { "@path": "/pw" } }),
  ];

  test("all four variants write the data model and ship it in the action", async ({ a2ui }) => {
    await a2ui.process(createSurface("tf", components, { name: "", bio: "", age: "", pw: "" }));
    await a2ui.settled();
    const page = a2ui.page;

    const name = page.locator("m3e-a2ui-text-field").nth(0).getByRole("textbox");
    await name.fill("Ada Lovelace");
    const bio = page.locator("m3e-a2ui-text-field").nth(1).getByRole("textbox");
    await bio.pressSequentially("line one");
    await bio.press("Enter");
    await bio.pressSequentially("line two");
    const age = page.locator("m3e-a2ui-text-field").nth(2).getByRole("spinbutton");
    await age.fill("36");
    const pw = page.locator("m3e-a2ui-text-field").nth(3).locator("input[type=password]");
    await expect(pw).toHaveCount(1);
    await pw.fill("hunter2");

    await expect.poll(() => a2ui.dataModel("tf")).toEqual({ name: "Ada Lovelace", bio: "line one\nline two", age: "36", pw: "hunter2" });

    await a2ui.clearOutbound();
    await page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, {
      name: "submit",
      surfaceId: "tf",
      sourceComponentId: "submit",
      context: { name: "Ada Lovelace", bio: "line one\nline two", age: "36", pw: "hunter2" },
    });
  });

  test("a re-render while typing does not reset the value or move the caret", async ({ a2ui }) => {
    await a2ui.process(createSurface("caret", components.slice(0, 2).map((c, i) => (i === 0 ? { ...c, children: ["short"] } : c)), { name: "" }));
    await a2ui.settled();
    const input = a2ui.page.locator("m3e-a2ui-text-field").getByRole("textbox");
    await input.pressSequentially("abcd");
    await input.press("ArrowLeft");
    await input.press("ArrowLeft");
    await input.pressSequentially("XY");
    // Every keystroke round-trips through the data model and back into the field.
    await expect.poll(() => a2ui.dataModel("caret")).toEqual({ name: "abXYcd" });
    await expect(input).toHaveValue("abXYcd");
    const caret = await input.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]);
    expect(caret).toEqual([4, 4]);
    // An agent-side update to the same path still reaches the field.
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "caret", path: "/name", value: "from the agent" } }]);
    await expect(input).toHaveValue("from the agent");
  });

  test("@checks errors appear only after the field has been touched", async ({ a2ui }) => {
    await a2ui.process(
      createSurface(
        "chk",
        [
          { id: "root", component: "Column", children: ["email", "ok"] },
          {
            id: "email",
            component: "TextField",
            label: "Email",
            value: { "@path": "/email" },
            checks: [{ condition: { "@call": "email", args: { value: { "@path": "/email" } } }, message: "Enter a valid email" }],
          },
          ...submit({}, "ok"),
        ],
        { email: "" },
      ),
    );
    await a2ui.settled();
    const field = a2ui.page.locator("m3e-a2ui-text-field m3e-text-field");
    const message = field.locator('[slot="error"]');
    // Invalid from the start (empty), but silent until the user has touched the field.
    await expect(field).not.toHaveAttribute("error", "");
    await expect(message).toHaveCount(0);
    await field.getByRole("textbox").fill("not-an-email");
    await expect(message).toHaveText("Enter a valid email");
    await expect(field).toHaveAttribute("error", "");
    await field.getByRole("textbox").fill("ada@example.com");
    await expect(message).toHaveCount(0);
  });
});

test.describe("CheckBox", () => {
  test("clicking the box and its label toggles the data model; the action carries the value", async ({ a2ui }) => {
    await a2ui.process(
      createSurface(
        "cb",
        [
          { id: "root", component: "Column", children: ["agree", "submit"] },
          { id: "agree", component: "CheckBox", label: "I agree", value: { "@path": "/agree" } },
          ...submit({ agree: { "@path": "/agree" } }),
        ],
        { agree: false },
      ),
    );
    await a2ui.settled();
    const box = a2ui.page.locator("m3e-a2ui-checkbox m3e-checkbox");
    await box.click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: true });
    await a2ui.page.getByText("I agree").click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: false });
    await a2ui.page.getByText("I agree").click();
    await expect.poll(() => a2ui.dataModel("cb")).toEqual({ agree: true });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "cb", sourceComponentId: "submit", context: { agree: true } });
  });
});

test.describe("ChoicePicker", () => {
  const options = [
    { label: "Red", value: "red" },
    { label: "Green", value: "green" },
    { label: "Blue", value: "blue" },
  ];
  const picker = (props: Record<string, unknown>) => [
    { id: "root", component: "Column", children: ["pick", "submit"] },
    { id: "pick", component: "ChoicePicker", label: "Colour", options, value: { "@path": "/colour" }, ...props },
    ...submit({ colour: { "@path": "/colour" } }),
  ];

  test("mutuallyExclusive checkbox style is a radio group", async ({ a2ui }) => {
    await a2ui.process(createSurface("radio", picker({ variant: "mutuallyExclusive" }), { colour: ["red"] }));
    await a2ui.settled();
    const radios = a2ui.page.getByRole("radio");
    await expect(radios).toHaveCount(3);
    await expect(a2ui.page.getByRole("radio", { name: "Red" })).toBeChecked();
    await a2ui.page.getByText("Blue", { exact: true }).click();
    await expect.poll(() => a2ui.dataModel("radio")).toEqual({ colour: ["blue"] });
    await expect(a2ui.page.getByRole("radio", { name: "Blue" })).toBeChecked();
    await expect(a2ui.page.getByRole("radio", { name: "Red" })).not.toBeChecked();
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "radio", sourceComponentId: "submit", context: { colour: ["blue"] } });
  });

  test("multipleSelection checkbox style adds and removes values", async ({ a2ui }) => {
    await a2ui.process(createSurface("multi", picker({ variant: "multipleSelection" }), { colour: [] }));
    await a2ui.settled();
    await a2ui.page.getByRole("checkbox", { name: "Red" }).click();
    await a2ui.page.getByRole("checkbox", { name: "Blue" }).click();
    await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["red", "blue"] });
    await a2ui.page.getByRole("checkbox", { name: "Red" }).click();
    await expect.poll(() => a2ui.dataModel("multi")).toEqual({ colour: ["blue"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "multi", sourceComponentId: "submit", context: { colour: ["blue"] } });
  });

  test("chips select exclusively or multiply", async ({ a2ui }) => {
    await a2ui.process(createSurface("chips", picker({ variant: "multipleSelection", displayStyle: "chips" }), { colour: [] }));
    await a2ui.settled();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Green" }).click();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Red" }).click();
    await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["green", "red"] });
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Green" }).click();
    await expect.poll(() => a2ui.dataModel("chips")).toEqual({ colour: ["red"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "chips", sourceComponentId: "submit", context: { colour: ["red"] } });
  });

  test("single-select chips replace the selection", async ({ a2ui }) => {
    await a2ui.process(createSurface("one", picker({ variant: "mutuallyExclusive", displayStyle: "chips" }), { colour: ["red"] }));
    await a2ui.settled();
    await a2ui.page.locator("m3e-filter-chip", { hasText: "Blue" }).click();
    await expect.poll(() => a2ui.dataModel("one")).toEqual({ colour: ["blue"] });
  });

  test("chips follow an updateDataModel that replaces the array", async ({ a2ui }) => {
    await a2ui.process(createSurface("follow", picker({ variant: "multipleSelection", displayStyle: "chips" }), { colour: ["red"] }));
    await a2ui.settled();
    const selected = () =>
      a2ui.page.locator("m3e-filter-chip").evaluateAll((chips) => chips.map((c) => [c.textContent!.trim(), (c as HTMLElement & { selected: boolean }).selected]));
    await expect.poll(selected).toEqual([["Red", true], ["Green", false], ["Blue", false]]);
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "follow", path: "/colour", value: ["green", "blue"] } }]);
    await expect.poll(selected).toEqual([["Red", false], ["Green", true], ["Blue", true]]);
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "follow", path: "/colour", value: [] } }]);
    await expect.poll(selected).toEqual([["Red", false], ["Green", false], ["Blue", false]]);
  });

  test("filterable is a combobox that filters as you type", async ({ a2ui }) => {
    await a2ui.process(createSurface("filter", picker({ variant: "multipleSelection", filterable: true }), { colour: [] }));
    await a2ui.settled();
    const combo = a2ui.page.locator("m3e-combobox");
    const input = combo.getByRole("combobox");
    await input.click();
    await input.pressSequentially("gr");
    const visibleOptions = a2ui.page.getByRole("option");
    await expect(visibleOptions).toHaveCount(1);
    await visibleOptions.first().click();
    await expect.poll(() => a2ui.dataModel("filter")).toEqual({ colour: ["green"] });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "filter", sourceComponentId: "submit", context: { colour: ["green"] } });
  });
});

test.describe("Slider", () => {
  test("keyboard input moves the thumb, writes the data model and shows the value", async ({ a2ui }) => {
    await a2ui.process(
      createSurface(
        "sl",
        [
          { id: "root", component: "Column", children: ["vol", "submit"] },
          { id: "vol", component: "Slider", label: "Volume", min: 0, max: 100, steps: 10, value: { "@path": "/vol" } },
          ...submit({ vol: { "@path": "/vol" } }),
        ],
        { vol: 30 },
      ),
    );
    await a2ui.settled();
    const thumb = a2ui.page.getByRole("slider", { name: "Volume" });
    await thumb.focus();
    await a2ui.page.keyboard.press("ArrowRight");
    await expect.poll(() => a2ui.dataModel("sl")).toEqual({ vol: 40 });
    await a2ui.page.keyboard.press("ArrowRight");
    await a2ui.page.keyboard.press("ArrowRight");
    await expect.poll(() => a2ui.dataModel("sl")).toEqual({ vol: 60 });
    await expect(a2ui.page.locator("m3e-a2ui-slider .value")).toHaveText("60");
    await a2ui.page.keyboard.press("End");
    await expect.poll(() => a2ui.dataModel("sl")).toEqual({ vol: 100 });
    await a2ui.page.keyboard.press("Home");
    await expect.poll(() => a2ui.dataModel("sl")).toEqual({ vol: 0 });
    await a2ui.process([{ version: "1.0", updateDataModel: { surfaceId: "sl", path: "/vol", value: 70 } }]);
    await expect(a2ui.page.locator("m3e-a2ui-slider .value")).toHaveText("70");
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "sl", sourceComponentId: "submit", context: { vol: 70 } });
  });
});

test.describe("DateTimeInput", () => {
  // The user's local time zone is the contract: pin it so the expected offsets are exact.
  test.use({ timezoneId: "America/Denver", locale: "en-US" });

  const surface = (extra: Record<string, unknown>, data: Record<string, unknown>, id: string) =>
    createSurface(
      id,
      [
        { id: "root", component: "Column", children: ["when", "submit"] },
        { id: "when", component: "DateTimeInput", label: "When", value: { "@path": "/when" }, ...extra },
        ...submit({ when: { "@path": "/when" } }),
      ],
      data,
    );

  const segment = (a2ui: { page: import("@playwright/test").Page }, name: string) => a2ui.page.getByRole("spinbutton", { name, exact: true });

  test("date: typed segments become YYYY-MM-DD", async ({ a2ui }) => {
    await a2ui.process(surface({ enableDate: true }, { when: "2026-12-15" }, "date"));
    await a2ui.settled();
    await expect(segment(a2ui, "Month")).toHaveText("12");
    await segment(a2ui, "Month").click();
    await a2ui.page.keyboard.type("01");
    await segment(a2ui, "Day").click();
    await a2ui.page.keyboard.type("20");
    await segment(a2ui, "Year").click();
    await a2ui.page.keyboard.type("2027");
    await expect.poll(() => a2ui.dataModel("date")).toEqual({ when: "2027-01-20" });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "date", sourceComponentId: "submit", context: { when: "2027-01-20" } });
  });

  test("time: typed segments become HH:mm", async ({ a2ui }) => {
    await a2ui.process(surface({ enableDate: false, enableTime: true }, { when: "09:30" }, "time"));
    await a2ui.settled();
    await expect(segment(a2ui, "Hour")).toHaveText("09");
    await segment(a2ui, "Hour").click();
    await a2ui.page.keyboard.type("0745");
    await expect.poll(() => a2ui.dataModel("time")).toEqual({ when: "07:45" });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "time", sourceComponentId: "submit", context: { when: "07:45" } });
  });

  test("time: min and max constrain the field (m3e min-time/max-time)", async ({ a2ui }) => {
    await a2ui.process(surface({ enableDate: false, enableTime: true, min: "09:00", max: "17:00" }, { when: "10:00" }, "bounds"));
    await a2ui.settled();
    const field = a2ui.page.locator("m3e-date-field");
    const validity = () => field.evaluate((el) => ({ under: (el as HTMLInputElement).validity.rangeUnderflow, over: (el as HTMLInputElement).validity.rangeOverflow }));
    await expect.poll(validity).toEqual({ under: false, over: false });
    await segment(a2ui, "Hour").click();
    await a2ui.page.keyboard.type("0745");
    await expect.poll(() => a2ui.dataModel("bounds")).toEqual({ when: "07:45" });
    await expect.poll(validity).toEqual({ under: true, over: false });
    await segment(a2ui, "Hour").click();
    await a2ui.page.keyboard.type("0615");
    await segment(a2ui, "Period").click();
    await a2ui.page.keyboard.press("P");
    await expect.poll(() => a2ui.dataModel("bounds")).toEqual({ when: "18:15" });
    await expect.poll(validity).toEqual({ under: false, over: true });
  });

  test("datetime: typed segments become an ISO instant with the local offset", async ({ a2ui }) => {
    // An incoming value in another zone is shown in the user's zone (09:30 Denver = 16:30Z).
    await a2ui.process(surface({ enableDate: true, enableTime: true }, { when: "2026-12-15T16:30:00Z" }, "dt"));
    await a2ui.settled();
    await expect(segment(a2ui, "Hour")).toHaveText("09");
    await segment(a2ui, "Month").click();
    await a2ui.page.keyboard.type("07");
    await segment(a2ui, "Day").click();
    await a2ui.page.keyboard.type("04");
    await segment(a2ui, "Year").click();
    await a2ui.page.keyboard.type("2026");
    // July is daylight time: the offset is -06:00, not the -07:00 of December.
    await expect.poll(() => a2ui.dataModel("dt")).toEqual({ when: "2026-07-04T09:30:00-06:00" });
    await a2ui.clearOutbound();
    await a2ui.page.getByRole("button", { name: "Submit" }).click();
    await expectAction(a2ui, { name: "submit", surfaceId: "dt", sourceComponentId: "submit", context: { when: "2026-07-04T09:30:00-06:00" } });
  });
});

/**
 * `TextField` and `DateTimeInput` reach into M3E shadow roots because M3E exposes no public accessor
 * for the native control (see `nativeControl()` in `src/components/text-field.ts` and `segments()`
 * in `src/components/date-time-input.ts`). If an @m3e/web release moves those internals, this test
 * fails by name instead of the `accessibility` label/description silently landing on the wrong node.
 */
test.describe("M3E internals the catalog depends on", () => {
  test("the shadow-root selectors still match, and the accessibility attributes land on them", async ({ a2ui }) => {
    const accessibility = { label: "Named", description: "Described" };
    await a2ui.process(
      createSurface("internals", [
        { id: "root", component: "Column", children: ["short", "long", "num", "date"] },
        { id: "short", component: "TextField", label: "Short", value: { "@path": "/short" }, accessibility },
        { id: "long", component: "TextField", label: "Long", variant: "longText", value: { "@path": "/long" }, accessibility },
        { id: "num", component: "TextField", label: "Num", variant: "number", value: { "@path": "/num" }, accessibility },
        { id: "date", component: "DateTimeInput", label: "When", value: { "@path": "/date" }, accessibility },
      ], { short: "", long: "", num: "", date: "" }),
    );
    await a2ui.settled();
    const { page } = a2ui;
    const probe = (host: string, inner: string) =>
      page.locator(host).evaluate((el, selector) => el.shadowRoot?.querySelector(selector)?.getAttribute("aria-label") ?? null, inner);

    const reached = {
      "m3e-text-field → input|textarea": await probe("m3e-text-field", "input, textarea"),
      "m3e-textarea → input|textarea": await probe("m3e-textarea", "input, textarea"),
      "m3e-number-field → input|textarea": await probe("m3e-number-field", "input, textarea"),
      "m3e-date-field → m3e-date-input": await probe("m3e-date-field", "m3e-date-input"),
    };
    expect(reached, "native control inside each M3E field's shadow root carries aria-label").toEqual({
      "m3e-text-field → input|textarea": "Named",
      "m3e-textarea → input|textarea": "Named",
      "m3e-number-field → input|textarea": "Named",
      "m3e-date-field → m3e-date-input": "Named",
    });
  });
});
