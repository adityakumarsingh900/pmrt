import { expect, test, type Page } from "@playwright/test";
import { createDefaultChecklist } from "../../src/core/checklist";
import { collectErrors, PLANNED_TRIP, store, TODAY } from "./helpers";

/** The width between the margins of an A4 page. */
const A4_WIDTH = 703;
const INK = "rgb(11, 33, 52)";
const WHITE = "rgb(255, 255, 255)";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const needsALook = (page: Page) => page.getByRole("region", { name: "Needs a look", exact: true });
const navigation = (page: Page) => page.getByRole("navigation", { name: "View" });
const saveStatus = (page: Page) => page.getByText("Saved on this device", { exact: true });

async function openDashboard(page: Page) {
  let count = 0;
  const checklist = createDefaultChecklist(() => `item-${++count}`);
  await store(page, JSON.stringify({ ...PLANNED_TRIP, checklist }));
  await page.goto("/dashboard");
  // The last section to appear, once every travel time has loaded.
  await expect(needsALook(page)).toBeVisible({ timeout: 15_000 });
}

async function showPaper(page: Page) {
  await page.setViewportSize({ width: A4_WIDTH, height: 1000 });
  await page.emulateMedia({ media: "print" });
}

/** What the page's own background and edges look like. */
const pageLook = (page: Page) =>
  page.evaluate(() => {
    const { backgroundColor, overflowY } = getComputedStyle(document.documentElement);
    return { backgroundColor, overflowY, backdrop: getComputedStyle(document.body, "::before").display };
  });

test("paper shows the trip's name, destination and dates, at the top left", async ({ page }) => {
  await openDashboard(page);
  await showPaper(page);
  const name = page.getByRole("heading", { level: 1, name: "Goa and Hampi", exact: true });
  await expect(name).toBeVisible();
  await expect(name).toHaveCSS("color", INK);
  expect(await name.boundingBox()).toMatchObject({ x: 0, y: 0, height: 30 });
  const details = page.getByRole("banner").getByText(/^Goa, /);
  await expect(details).toBeVisible();
  await expect(details).toContainText("16");
  await expect(details).toContainText("20 January");
  await expect(details).toContainText("5 days");
  expect(await pageLook(page)).toEqual({
    backgroundColor: WHITE,
    overflowY: "visible",
    backdrop: "none",
  });
});

test("paper has no app controls", async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator("button:visible")).not.toHaveCount(0);
  await showPaper(page);
  await expect(navigation(page)).toBeHidden();
  await expect(saveStatus(page)).toBeHidden();
  await expect(needsALook(page)).toBeHidden();
  await expect(page.locator("button:visible")).toHaveCount(0);
  await expect(page.getByText("Photos from Wikimedia Commons, cropped:")).toBeHidden();
});

test("an open pop-up is not on paper, and does not cut the page off", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Reset list", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await showPaper(page);
  await expect(dialog).toBeHidden();
  expect(await pageLook(page)).toMatchObject({ overflowY: "visible" });
  await expect(page.locator("main")).toBeVisible();
});

test("paper has no focus ring and no shadows", async ({ page }) => {
  await openDashboard(page);
  const firstItem = page.getByRole("checkbox").first();
  await page.getByRole("button", { name: "Reset list", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(firstItem).toBeFocused();
  await expect(firstItem).toHaveCSS("outline-style", "solid");
  await showPaper(page);
  await expect(firstItem).toHaveCSS("outline-style", "none");
  const shadows = await page
    .locator("body *")
    .evaluateAll((all) => all.filter((element) => getComputedStyle(element).boxShadow !== "none").length);
  expect(shadows).toBe(0);
});

test("back on screen, the page looks as before", async ({ page }) => {
  await openDashboard(page);
  const before = await pageLook(page);
  await showPaper(page);
  await page.emulateMedia({ media: "screen" });
  await expect(navigation(page)).toBeVisible();
  await expect(saveStatus(page)).toBeVisible();
  await expect(needsALook(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", WHITE);
  expect(await pageLook(page)).toEqual(before);
});
