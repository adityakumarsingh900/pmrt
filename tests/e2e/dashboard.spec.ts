import { expect, test, type Locator, type Page } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import type { Stop, TripDoc } from "../../src/core/trip";
import { FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { NO_ROUTE_PLACE_ID, SLOW_PLACE_ID } from "../../src/providers/fake-places";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
  PLANNED_TRIP,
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

const totals = (page: Page) => page.getByRole("region", { name: "Trip totals", exact: true });
/** The lines below a label in the strip, such as "5 days" and "4 nights" below "Length". */
const total = (page: Page, label: string): Locator =>
  totals(page)
    .locator("dl > div")
    .filter({ has: page.getByRole("term").filter({ hasText: new RegExp(`^${label}$`) }) })
    .getByRole("definition");
const travelTime = (page: Page) => total(page, "Total travel time");
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

async function openDashboard(page: Page, trip: TripDoc) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/** A two-day trip with all its places on the first day. */
function shortTrip(stops: Stop[]): TripDoc {
  return { ...SAVED_TRIP, days: [{ id: "d1", stops }, { id: "d2", stops: [] }] };
}

const AIRPORT: Stop = { id: "airport", placeId: "fake-goa-airport", label: "Goa Airport" };
const HOTEL: Stop = {
  id: "hotel",
  placeId: "fake-sea-view-hotel",
  label: "Sea View Hotel",
  isLodging: true,
};
const GARDEN_TABLE: Stop = { id: "garden-table", label: "Garden table" };

// Driving between the places of `PLANNED_TRIP`, in order: 32 + 11 + 9 + 26 + 23 + 67 + 1 + 399 = 568 minutes.
// The way to the last one, a custom card, has no time.
const PLANNED_TRAVEL = ["9 hr 28 min", "At least. 1 travel time is missing"];

async function expectPlannedTotals(page: Page) {
  await expect(total(page, "Length")).toHaveText(["5 days", "4 nights"]);
  // Sea View Hotel and Palm Hostel. The night at Spice Farm has no hotel.
  await expect(total(page, "Stays")).toHaveText("2");
  await expect(total(page, "Stops")).toHaveText("10");
  await expect(travelTime(page)).toHaveText(PLANNED_TRAVEL);
}

test("the strip shows the trip's totals, and says when a travel time is missing", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectPlannedTotals(page);
});

test("a trip with every travel time known has a complete total", async ({ page }) => {
  await openDashboard(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => ({ ...day, stops: day.stops.filter((stop) => stop.placeId) })),
  });
  await expect(travelTime(page)).toHaveText(["9 hr 28 min", "Between all places"]);
  await expect(totals(page)).not.toContainText("At least");
});

test("a trip without any travel time says so", async ({ page }) => {
  await openDashboard(
    page,
    shortTrip([
      GARDEN_TABLE,
      AIRPORT,
      { id: "island", placeId: NO_ROUTE_PLACE_ID, label: "Remote Island" },
    ]),
  );
  await expect(travelTime(page)).toHaveText(["No times yet", "2 travel times are missing"]);
});

test("only the travel total waits for loading, and the strip keeps its height", async ({ page }) => {
  // Stopped, so the slow routes load only when the test moves the time on.
  await page.clock.install({ time: new Date(TODAY) });
  await page.clock.pauseAt(new Date(TODAY));
  await openDashboard(
    page,
    shortTrip([AIRPORT, { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" }, HOTEL]),
  );
  await expect(travelTime(page)).toHaveText(["Adding up", "Travel times are loading"]);
  await expect(total(page, "Length")).toHaveText(["2 days", "1 night"]);
  await expect(total(page, "Stays")).toHaveText("1");
  await expect(total(page, "Stops")).toHaveText("3");
  const before = await totals(page).boundingBox();
  expect(before).not.toBeNull();

  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  // 17 + 13 minutes.
  await expect(travelTime(page)).toHaveText(["30 min", "Between all places"]);
  expect(await totals(page).boundingBox()).toEqual(before);
});

test("deleting a place and Undo both show in the totals", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectPlannedTotals(page);

  await view(page, "Planner").click();
  await page.getByRole("button", { name: "Delete Baga Beach", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Delete Baga Beach?" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await view(page, "Dashboard").click();
  await expect(totals(page)).toBeVisible();
  // Read once, without waiting for a later update.
  expect(await total(page, "Stops").textContent()).toBe("9");
  // Goa Airport to Fort Aguada takes 21 minutes, in place of 32 + 11.
  await expect(travelTime(page)).toHaveText(["9 hr 6 min", "At least. 1 travel time is missing"]);

  await view(page, "Planner").click();
  await page.getByRole("banner").getByRole("button", { name: "Undo", exact: true }).click();
  await view(page, "Dashboard").click();
  await expect(totals(page)).toBeVisible();
  expect(await total(page, "Stops").textContent()).toBe("10");
  await expectPlannedTotals(page);
});

test("a refresh keeps the trip and its totals, and saves nothing derived", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectPlannedTotals(page);
  expect(await savedTrip(page)).toStrictEqual(PLANNED_TRIP);

  await page.reload();
  await expectPlannedTotals(page);
  expect(await savedTrip(page)).toStrictEqual(PLANNED_TRIP);
});

const WEEKDAY_OR_MONTH =
  /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

test("a trip without a start date shows no weekday or month", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, startDate: undefined });
  await expectPlannedTotals(page);
  await expect(page.getByRole("banner").getByText("Goa, 5 days", { exact: true })).toBeVisible();
  // A credited photo can have a month in its title.
  const text = Object.values(PHOTOS).reduce(
    (rest, { title }) => rest.replaceAll(title, ""),
    await page.locator("body").innerText(),
  );
  expect(text).not.toMatch(WEEKDAY_OR_MONTH);
});

test("there are no clock times", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectPlannedTotals(page);
  expect(await page.locator("body").innerText()).not.toMatch(
    /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i,
  );
});

test("a trip without places shows a message that leads to the planner", async ({ page }) => {
  await openDashboard(page, SAVED_TRIP);
  await expect(page.getByRole("heading", { level: 2, name: "Nothing to show yet" })).toBeVisible();
  await expect(totals(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Go to the planner" }).click();
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
});

test("the trip name is a heading, and cannot be edited", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectPlannedTotals(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Goa and Hampi");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toHaveCount(0);
});

const LONG_NAME = "Goa".repeat(20);

for (const { what, trip, width } of [
  { what: "a normal trip", trip: PLANNED_TRIP, width: 360 },
  { what: "the longest trip", trip: longTrip(), width: 360 },
  { what: "the longest trip", trip: longTrip(), width: 768 },
  { what: "a trip without places", trip: SAVED_TRIP, width: 360 },
  { what: "a long name without spaces", trip: { ...PLANNED_TRIP, title: LONG_NAME }, width: 360 },
]) {
  test(`${what} does not scroll sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await openDashboard(page, trip);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(trip.title);
    if (trip === SAVED_TRIP) {
      await expect(page.getByRole("link", { name: "Go to the planner" })).toBeVisible();
    } else {
      // The widest text, once every travel time has loaded.
      await expect(travelTime(page).last()).toHaveText(/^At least\. /, { timeout: 15_000 });
    }
    expect(await horizontalOverflow(page)).toBe(0);
  });
}
