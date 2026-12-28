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
