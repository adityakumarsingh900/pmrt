import { expect, test } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import { contrast, parseColor } from "../unit/contrast";
import { horizontalOverflow, lightestPixelBehind } from "./helpers";

const HEADLINE = "Plan your trip one day at a time";

test("home page loads without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Itinerary Studio");
  await expect(page.getByRole("heading", { level: 1, name: HEADLINE })).toBeVisible();
  expect(errors).toEqual([]);
});

test("home page does not scroll sideways", async ({ page }) => {
  await page.goto("/");
  expect(await horizontalOverflow(page)).toBe(0);

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await horizontalOverflow(page)).toBe(0);
});

test("every photo is credited with a source link and a licence link", async ({ page }) => {
  await page.goto("/");
  const credits = page.getByRole("contentinfo").getByRole("listitem");
  const photos = Object.values(PHOTOS);
  await expect(credits).toHaveCount(photos.length);
  for (const [index, photo] of photos.entries()) {
    const credit = credits.nth(index);
    await expect(credit).toContainText(photo.author);
    await expect(credit.getByRole("link", { name: photo.title, exact: true })).toHaveAttribute(
      "href",
      photo.sourceUrl,
    );
    await expect(credit.getByRole("link", { name: photo.licence, exact: true })).toHaveAttribute(
      "href",
      photo.licenceUrl,
    );
  }
});

test("banner text is at least 4.5:1", async ({ page }) => {
  await page.goto("/");
  // Without the photo, the text would pass on the plain backdrop.
  const photo = page.locator('img[src*="home-banner"]');
  await expect
    .poll(() => photo.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);

  for (const text of [
    page.getByRole("heading", { level: 1 }),
    page.getByText(/^Add the places you want to visit/),
  ]) {
    const colour = await text.evaluate((element) => getComputedStyle(element).color);
    const behind = await lightestPixelBehind(page, text);
    expect(contrast(parseColor(colour), behind)).toBeGreaterThanOrEqual(4.5);
  }
});
