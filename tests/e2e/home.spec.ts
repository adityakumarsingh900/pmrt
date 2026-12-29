import { expect, test, type Locator, type Page } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import type { TripDoc } from "../../src/core/trip";
import { TRIP_KEY } from "../../src/store/trip-storage";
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

const TODAY = "2026-12-29T12:00:00Z";

async function openHome(page: Page, now = TODAY) {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/");
  const form = page.getByRole("form", { name: "New trip" });
  // Empty until the page's code runs, and clicks and typing before that can get lost.
  await expect(form.getByLabel(/^Start date/)).not.toHaveValue("");
  return {
    form,
    search: form.getByRole("combobox", { name: "Where are you going?" }),
    date: form.getByLabel(/^Start date/),
    days: form.getByRole("textbox", { name: "Number of days" }),
    submit: form.getByRole("button", { name: "Start planning" }),
    card: (name: string) => page.getByRole("button", { name, exact: true }),
  };
}

/** Sets a date that the picker would refuse. */
function forceDate(date: Locator, value: string) {
  return date.evaluate((element: HTMLInputElement, text) => {
    // React replaces `value` on the element, and ignores changes made through it.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

function savedTrip(page: Page): Promise<TripDoc> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), TRIP_KEY);
}

test("searching, picking and submitting opens the planner", async ({ page }) => {
  const { form, search, days, submit } = await openHome(page);
  await search.fill("hampi");
  await form.getByRole("option").first().click();

  const change = form.getByRole("button", { name: "Change destination" });
  await expect(change).toBeFocused();
  await expect(form.getByText("Hampi, Karnataka, India")).toBeVisible();
  await expect(form.locator('img[src*="hampi"]')).toBeVisible();

  await change.click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await search.fill("hampi");
  await expect(form.getByRole("option").first()).toBeVisible();
  await search.press("Enter");

  await form.getByRole("button", { name: "One day less" }).click();
  await expect(days).toHaveValue("2");
  await expect(form.getByText("Wednesday 30 December to Thursday 31 December")).toBeVisible();
  await submit.click();

  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "Trip to Hampi" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Wednesday 30 December",
    "Thursday 31 December",
  ]);
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible();
});

test("a destination card fills in the destination and keeps focus", async ({ page }) => {
  const { form, card } = await openHome(page);
  await card("Goa").click();

  await expect(form.getByText("Goa, India")).toBeVisible();
  await expect(form).toBeInViewport();
  await expect(card("Goa")).toBeFocused();
  await expect(card("Goa")).toHaveAttribute("aria-pressed", "true");

  await card("Jaipur").click();
  await expect(form.getByText("Jaipur, Rajasthan, India")).toBeVisible();
  await expect(card("Goa")).toHaveAttribute("aria-pressed", "false");
});

test.describe("behind UTC", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("tomorrow is pre-filled from the device's own date", async ({ page }) => {
    // 22:30 on the 29th in Los Angeles, and already the 30th in UTC.
    const { form, date } = await openHome(page, "2026-12-30T06:30:00Z");
    await expect(date).toHaveValue("2026-12-30");
    await expect(date).toHaveAttribute("min", "2026-12-29");
    await expect(form.getByText("Wednesday 30 December to Friday 1 January")).toBeVisible();
  });
});

test("the date cannot be typed, and clearing it gives a trip without dates", async ({ page }) => {
  const { form, date, submit, card } = await openHome(page);
  await date.focus();
  await page.keyboard.type("01022030");
  await page.keyboard.press("Backspace");
  await expect(date).toHaveValue("2026-12-30");

  const clear = form.getByRole("button", { name: "Clear start date" });
  await clear.click();
  await expect(date).toHaveValue("");
  await expect(date).toBeFocused();
  await expect(clear).toHaveCount(0);
  await expect(form.getByText("Day 1 to Day 3, no dates yet")).toBeVisible();

  await card("Goa").click();
  await submit.click();
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("listitem")).toHaveText(["Day 1", "Day 2", "Day 3"]);
  expect(await savedTrip(page)).not.toHaveProperty("startDate");
});

test("the number of days stops at 1 and 30", async ({ page }) => {
  const { form, days } = await openHome(page);
  const less = form.getByRole("button", { name: "One day less" });
  const more = form.getByRole("button", { name: "One day more" });

  await days.fill("2");
  await less.click();
  await expect(days).toHaveValue("1");
  await expect(less).toBeDisabled();

  await days.fill("29");
  await more.click();
  await expect(days).toHaveValue("30");
  await expect(more).toBeDisabled();
});

test("each wrong field shows an error and gets focus", async ({ page }) => {
  const { form, search, date, days, submit, card } = await openHome(page);
  const placeError = form.getByText("Choose a place from the list.");
  const dateError = form.getByText("Choose today or a later date.");
  const daysError = form.getByText("Enter 1 to 30 days.");

  await search.fill("zzz");
  await forceDate(date, "2026-12-28");
  await days.fill("31");
  await submit.click();
  await expect(search).toBeFocused();
  await expect(search).toHaveAccessibleDescription("Choose a place from the list.");
  await expect(placeError).toBeVisible();
  await expect(dateError).toBeVisible();
  await expect(daysError).toBeVisible();

  await card("Goa").click();
  await expect(placeError).toHaveCount(0);
  await submit.click();
  await expect(date).toBeFocused();
  await expect(date).toHaveAccessibleDescription("Choose today or a later date.");

  await forceDate(date, "2026-12-29");
  await expect(dateError).toHaveCount(0);
  for (const text of ["31", "0", "2.5", "two", ""]) {
    await days.fill(text);
    await submit.click();
    await expect(days).toBeFocused();
    await expect(days).toHaveAccessibleDescription("Enter 1 to 30 days.");
  }

  await days.fill("1");
  await expect(daysError).toHaveCount(0);
  await days.press("Enter");
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("listitem")).toHaveText(["Tuesday 29 December"]);
});

test("a date that passed while the page was open is refused", async ({ page }) => {
  const { form, date, submit, card } = await openHome(page);
  await card("Goa").click();
  await page.clock.setFixedTime(new Date("2026-12-31T12:00:00Z"));
  await submit.click();

  await expect(form.getByText("Choose today or a later date.")).toBeVisible();
  await expect(date).toHaveValue("2026-12-30");
  await expect(date).toBeFocused();
});

test("a double click creates one trip, and Back shows an empty form", async ({ page }) => {
  // Counts the saves, because a second trip would replace the first.
  await page.addInitScript((key) => {
    const counter = window as unknown as { saves: number };
    counter.saves = 0;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) counter.saves += 1;
      setItem.call(this, name, value);
    };
  }, TRIP_KEY);
  const { form, search, date, days, submit, card } = await openHome(page);
  await card("Goa").click();
  await form.getByRole("button", { name: "Clear start date" }).click();
  await days.fill("5");
  await submit.dblclick();

  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("listitem")).toHaveCount(5);
  expect(await page.evaluate(() => (window as unknown as { saves: number }).saves)).toBe(1);

  await page.goBack();
  await expect(search).toHaveValue("");
  await expect(date).toHaveValue("2026-12-30");
  await expect(days).toHaveValue("3");
  await expect(card("Goa")).toHaveAttribute("aria-pressed", "false");
  await expect(submit).not.toHaveAttribute("aria-busy");

  await search.fill("hampi");
  await expect(form.getByRole("option").first()).toBeVisible();
});

test("a photo that fails to load does not block submitting", async ({ page }) => {
  await page.route(/_next\/image.*goa/, (route) => route.abort());
  const { form, submit, card } = await openHome(page);
  await card("Goa").click();
  await expect(form.getByText("Goa, India")).toBeVisible();
  await submit.click();
  await expect(page).toHaveURL("/planner");
});

test("the planner without a trip links to Home", async ({ page }) => {
  await page.goto("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "No trip yet" })).toBeVisible();
  await page.getByRole("link", { name: "Start a trip on the home page" }).click();
  await expect(page).toHaveURL("/");
});
