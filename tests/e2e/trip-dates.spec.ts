import { expect, test, type Page } from "@playwright/test";
import {
  collectErrors,
  expectDays,
  horizontalOverflow,
  SAVED_TRIP,
  savedTrip,
  store,
  TODAY,
} from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const datesButton = (page: Page) => page.getByRole("button", { name: /^Change dates and length: / });

async function openDates(page: Page, trip = SAVED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await datesButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Trip dates and length" });
  await expect(dialog).toBeVisible();
  return {
    dialog,
    date: dialog.getByLabel(/^Start date/),
    days: dialog.getByRole("textbox", { name: "Number of days" }),
    save: dialog.getByRole("button", { name: "Save" }),
    cancel: dialog.getByRole("button", { name: "Cancel" }),
  };
}

test("saving a new date and length changes the trip and closes the pop-up", async ({ page }) => {
  const { dialog, date, days, save } = await openDates(page);
  await expect(date).toHaveValue("2027-01-16");
  await expect(days).toHaveValue("5");

  await date.fill("2027-01-30");
  await days.fill("3");
  await expect(dialog.getByText("Saturday 30 January to Monday 1 February")).toBeVisible();
  expect(await savedTrip(page)).toEqual(SAVED_TRIP);
  await save.click();

  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(datesButton(page)).toHaveAccessibleName(
    "Change dates and length: 30 January to 1 February, 3 days",
  );
  await expectDays(page, ["Saturday 30 January", "Sunday 31 January", "Monday 1 February"]);
  expect(await savedTrip(page)).toEqual({
    ...SAVED_TRIP,
    startDate: "2027-01-30",
    days: SAVED_TRIP.days.slice(0, 3),
  });
});

test("Cancel changes nothing", async ({ page }) => {
  const { dialog, date, days, cancel } = await openDates(page);
  await date.fill("2027-01-30");
  await days.fill("3");
  await cancel.click();

  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(datesButton(page)).toHaveText("16 to 20 January, 5 days");
  expect(await savedTrip(page)).toEqual(SAVED_TRIP);
});

test("the dashboard shows the dates and length as text", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await page.goto("/dashboard");
  const header = page.getByRole("banner");
  await expect(header.getByText("Goa, 16 to 20 January, 5 days", { exact: true })).toBeVisible();
  await expect(datesButton(page)).toHaveCount(0);
});

test("a long destination wraps in a narrow header", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const label = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, Wales";
  await store(page, JSON.stringify({ ...SAVED_TRIP, destination: { placeId: "fake-goa", label } }));
  await page.goto("/planner");
  await expect(datesButton(page)).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBe(0);
});
