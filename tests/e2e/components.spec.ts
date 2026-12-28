import { expect, test, type Page } from "@playwright/test";

const PREVIEW_PATH = "/dev/components";

function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("preview page loads without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto(PREVIEW_PATH);

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Components");
  await expect(page.getByRole("heading", { level: 1, name: "Components" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("preview page does not scroll sideways", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  expect(await horizontalOverflow(page)).toBe(0);

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await horizontalOverflow(page)).toBe(0);
});

test("body text uses Albert Sans", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  await expect(page.locator("body")).toHaveCSS("font-family", /^"?Albert Sans/);
});

test("buttons work by keyboard, and a disabled button is skipped", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Click counter" });
  const count = demo.getByRole("button", { name: "Count", exact: true });

  await page.getByRole("group", { name: "Long label" }).getByRole("button").focus();
  await page.keyboard.press("Tab");
  await expect(count).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(demo.getByText("Clicks: 1")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(demo.getByText("Clicks: 2")).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(demo.getByRole("button", { name: "Count, loading" })).toBeFocused();
});

test("a loading button takes focus and ignores clicks", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Click counter" });
  const loading = demo.getByRole("button", { name: "Count, loading" });

  await loading.focus();
  await expect(loading).toBeFocused();
  await expect(loading).toHaveAttribute("aria-disabled", "true");
  await expect(loading).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  // Playwright waits for `aria-disabled` to clear unless the click is forced.
  await loading.click({ force: true });

  // The next click is the first one counted.
  await demo.getByRole("button", { name: "Count", exact: true }).click();
  await expect(demo.getByText("Clicks: 1")).toBeVisible();
});

test("a loading button does not submit its form", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const form = page.getByRole("form", { name: "Submit demo" });
  const save = form.getByRole("button", { name: "Save" });
  const field = form.getByRole("textbox");

  await save.click({ force: true });
  await field.press("Enter");

  // Once loading ends, the same Enter submits, and it is the first submit counted.
  await form.getByRole("button", { name: "Toggle loading" }).click();
  await expect(save).not.toHaveAttribute("aria-disabled");
  await field.press("Enter");
  await expect(form.getByText("Submits: 1")).toBeVisible();
});

test("every button has an accessible name", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const buttons = await page.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) await expect(button).toHaveAccessibleName(/\S/);
});

test("every button is at least 44 px on a touch screen", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Buttons are smaller with a mouse.");
  await page.goto(PREVIEW_PATH);
  const buttons = await page.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    const name = await button.evaluate((element) => element.ariaLabel ?? element.textContent);
    const box = await button.boundingBox();
    expect(box?.width, `width of "${name}"`).toBeGreaterThanOrEqual(44);
    expect(box?.height, `height of "${name}"`).toBeGreaterThanOrEqual(44);
  }
});

for (const surface of ["the backdrop", "a panel"]) {
  test(`a focused button on ${surface} has a two-tone ring`, async ({ page }) => {
    await page.goto(PREVIEW_PATH);
    const group = page.getByRole("group", { name: `Buttons on ${surface}` });
    for (const button of [
      group.getByRole("button", { name: "Primary" }),
      group.getByRole("button", { name: surface === "a panel" ? "Close" : "Undo", exact: true }),
    ]) {
      await button.focus();
      await expect(button).toHaveCSS("outline-style", "solid");
      await expect(button).toHaveCSS("outline-width", "2px");
      await expect(button).toHaveCSS("outline-color", "rgb(255, 255, 255)");
      await expect(button).toHaveCSS("box-shadow", "rgb(11, 33, 52) 0px 0px 0px 2px");
    }
  });
}

test("clicking a label focuses its field, and typing works", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const group = page.getByRole("group", { name: "Text fields on a panel" });
  const field = group.getByRole("textbox", { name: "Plain" });

  await group.getByText("Plain", { exact: true }).click();
  await expect(field).toBeFocused();
  await page.keyboard.type("Lisbon");
  await expect(field).toHaveValue("Lisbon");
});

test("a field is described by its hint and error, and marked invalid only with an error", async ({
  page,
}) => {
  await page.goto(PREVIEW_PATH);
  const group = page.getByRole("group", { name: "Text fields on a panel" });

  const invalid = group.getByRole("textbox", { name: "With error" });
  await expect(invalid).toHaveAttribute("aria-invalid", "true");
  await expect(invalid).toHaveAccessibleDescription(
    "A city, region or country. Choose a destination.",
  );

  const hinted = group.getByRole("textbox", { name: "With hint" });
  await expect(hinted).not.toHaveAttribute("aria-invalid");
  await expect(hinted).toHaveAccessibleDescription("You can change this later.");
});

test("every field is at least 44 px high with 16 px text", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const fields = await page.locator("input").all();
  expect(fields.length).toBeGreaterThan(0);
  for (const field of fields) {
    await expect(field).toHaveCSS("font-size", "16px");
    expect((await field.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});
