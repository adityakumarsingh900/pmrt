import { expect, test, type Locator, type Page } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import { TRIP_KEY } from "../../src/store/trip-storage";
import { contrast, parseColor } from "../unit/contrast";
import {
  collectErrors,
  horizontalOverflow,
  lightestPixelBehind,
  openHome,
  SAVED_TRIP,
  savedTrip,
  store,
} from "./helpers";

const HEADLINE = "Plan your trip one day at a time";

test("home page loads without console errors", async ({ page }) => {
  const errors = collectErrors(page);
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

/** Sets a date that the picker would refuse. */
function forceDate(date: Locator, value: string) {
  return date.evaluate((element: HTMLInputElement, text) => {
    // React replaces `value` on the element, and ignores changes made through it.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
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

test("the date cannot be typed, but it can be cleared", async ({ page }) => {
  const { form, date } = await openHome(page);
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

test("every field is white with a border that turns red when wrong", async ({ page }) => {
  const { form, search, date, days, submit, card } = await openHome(page);
  const white = "rgb(255, 255, 255)";
  const line = "rgb(63, 86, 106)";
  for (const field of [search, date, days]) {
    await expect(field).toHaveCSS("background-color", white);
    await expect(field).toHaveCSS("border-color", line);
  }

  await forceDate(date, "2026-12-28");
  await days.fill("31");
  await submit.click();
  for (const field of [search, date, days]) {
    await expect(field).toHaveCSS("border-color", "rgb(179, 38, 30)");
  }

  await card("Goa").click();
  const chosen = form.getByRole("button", { name: "Change destination" }).locator("..");
  await expect(chosen).toHaveCSS("background-color", white);
  await expect(chosen).toHaveCSS("border-color", line);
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

const storedText = (page: Page) => page.evaluate((key) => localStorage.getItem(key), TRIP_KEY);

const replaceDialog = (page: Page) =>
  page.getByRole("dialog", { name: "Replace your saved trip?" });

for (const { name, trip, title, summary, firstDay } of [
  {
    name: "with a date",
    trip: SAVED_TRIP,
    title: "Goa and Hampi",
    summary: "16 to 20 January, 5 days",
    firstDay: "Saturday 16 January",
  },
  {
    name: "without a date or a title",
    trip: { ...SAVED_TRIP, startDate: undefined, title: "" },
    title: "Trip to Goa",
    summary: "5 days",
    firstDay: "Day 1",
  },
  {
    name: "that started in the past",
    trip: { ...SAVED_TRIP, startDate: "2026-11-29" },
    title: "Goa and Hampi",
    summary: "29 November to 3 December, 5 days",
    firstDay: "Sunday 29 November",
  },
]) {
  test(`a saved trip ${name} can be continued`, async ({ page }) => {
    await store(page, JSON.stringify(trip));
    await openHome(page);
    const saved = page.getByRole("region", { name: "Saved trip" });
    await expect(saved.getByText(title, { exact: true })).toBeVisible();
    await expect(saved.getByText(summary, { exact: true })).toBeVisible();
    await expect(saved.locator('img[src*="goa"]')).toBeVisible();

    await saved.getByRole("link", { name: "Continue planning" }).click();
    await expect(page).toHaveURL("/planner");
    await expect(page.getByRole("listitem").first()).toHaveText(firstDay);
  });
}

test("keeping the saved trip changes nothing", async ({ page }) => {
  const text = JSON.stringify(SAVED_TRIP);
  await store(page, text);
  const { form, date, days, submit, card } = await openHome(page);
  await card("Jaipur").click();
  await days.fill("4");
  const dialog = replaceDialog(page);

  for (const close of [
    () => dialog.getByRole("button", { name: "Keep saved trip" }).click(),
    () => dialog.getByRole("button", { name: "Close" }).click(),
    () => page.keyboard.press("Escape"),
  ]) {
    // Enter in a field, so focus has to move to the button.
    await days.press("Enter");
    await expect(dialog).toContainText(
      `Starting a new trip replaces "Goa and Hampi" on this device. You can't undo this.`,
    );
    await close();
    await expect(dialog).toBeHidden();
    await expect(submit).toBeFocused();
    expect(await storedText(page)).toBe(text);
    await expect(page).toHaveURL("/");
    await expect(form.getByText("Jaipur, Rajasthan, India")).toBeVisible();
    await expect(date).toHaveValue("2026-12-30");
    await expect(days).toHaveValue("4");
  }
});

test("replacing the saved trip opens the planner with the new one", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  const { submit, card } = await openHome(page);
  await card("Jaipur").click();
  await submit.click();
  await replaceDialog(page).getByRole("button", { name: "Replace trip" }).dblclick();

  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "Trip to Jaipur" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(3);
  expect((await savedTrip(page)).title).toBe("Trip to Jaipur");

  await page.goBack();
  await expect(page.getByRole("region", { name: "Saved trip" })).toContainText("Trip to Jaipur");
  await expect(replaceDialog(page)).toBeHidden();
});

test("a wrong form shows errors before asking to replace the saved trip", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  const { form, search, submit } = await openHome(page);
  await expect(page.getByRole("link", { name: "Continue planning" })).toBeVisible();
  await submit.click();
  await expect(form.getByText("Choose a place from the list.")).toBeVisible();
  await expect(search).toBeFocused();
  await expect(replaceDialog(page)).toBeHidden();
});

test("an unreadable trip shows a message, and a new one needs no confirmation", async ({ page }) => {
  await store(page, '{"version":1,"title":');
  const { submit, card } = await openHome(page);
  const message = page.getByRole("status").filter({ hasText: "We couldn't open your saved trip" });
  await expect(message).toContainText(
    "The saved data on this device can't be read. You can start a new trip below.",
  );
  await expect(page.getByRole("link", { name: "Continue planning" })).toHaveCount(0);

  await card("Goa").click();
  await submit.click();
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "Trip to Goa" })).toBeVisible();
});

for (const saved of [false, true]) {
  test(`the new trip does not flash on Home ${saved ? "when replacing" : "when creating"}`, async ({
    page,
  }) => {
    if (saved) await store(page, JSON.stringify(SAVED_TRIP));
    const { submit, card } = await openHome(page);
    await card("Jaipur").click();
    // Records every time the new trip's title is on a visible Home page.
    await page.evaluate(() => {
      const log = window as unknown as { flashes: number };
      log.flashes = 0;
      new MutationObserver(() => {
        const panel = document.querySelector<HTMLElement>('section[aria-label="Saved trip"]');
        if (panel?.checkVisibility() && panel.textContent?.includes("Trip to Jaipur")) {
          log.flashes += 1;
        }
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    });
    await submit.click();
    if (saved) await replaceDialog(page).getByRole("button", { name: "Replace trip" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Trip to Jaipur" })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { flashes: number }).flashes)).toBe(0);
  });
}
