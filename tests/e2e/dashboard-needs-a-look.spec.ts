import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Stop, TripDoc } from "../../src/core/trip";
import { FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { SLOW_PLACE_ID } from "../../src/providers/fake-places";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
  PLANNED_TRIP,
  SAVED_TRIP,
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

const strip = (page: Page) => page.getByRole("region", { name: "Needs a look", exact: true });
const items = (page: Page) => strip(page).getByRole("link");
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });
const day = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });

const NO_HOTEL = "No hotel Night of Sunday 17 January";
const PACKED = "Packed day Wednesday 20 January";
const MISSING_TIME = "Travel time missing Wednesday 20 January, to Garden table";

async function openDashboard(page: Page, trip: TripDoc) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Trip totals", exact: true })).toBeVisible();
}

async function expectItems(page: Page, names: string[]) {
  await expect(items(page)).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(items(page).nth(index)).toHaveAccessibleName(name);
  }
}

/** The day's heading has focus, and its panel starts at the top, or as near as the end of the page allows. */
async function expectOpenedAt(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeFocused();
  await expect(page).toHaveURL("/planner");
  await expect
    .poll(() =>
      day(page, name).evaluate((panel) => {
        const { top } = panel.getBoundingClientRect();
        const root = document.documentElement;
        const atEnd = root.scrollTop + window.innerHeight >= root.scrollHeight - 1;
        return top >= 0 && (top <= 24 || (atEnd && top < window.innerHeight));
      }),
    )
    .toBe(true);
}

test("each item opens the planner at its day, also after returning", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectItems(page, [NO_HOTEL, PACKED, MISSING_TIME]);

  for (const [item, name] of [
    [NO_HOTEL, "Sunday 17 January"],
    [PACKED, "Wednesday 20 January"],
    [MISSING_TIME, "Wednesday 20 January"],
    [NO_HOTEL, "Sunday 17 January"],
  ]) {
    await strip(page).getByRole("link", { name: item, exact: true }).click();
    await expectOpenedAt(page, name);
    await view(page, "Dashboard").click();
    await expect(strip(page)).toBeVisible();
  }
});

test("an item opens with the keyboard, and Back returns to the dashboard", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await items(page).first().press("Enter");
  await expectOpenedAt(page, "Sunday 17 January");
  await page.goBack();
  await expect(page).toHaveURL("/dashboard");
  await expect(strip(page)).toBeVisible();
});

test("a late day of the longest trip opens, also a second time", async ({ page }) => {
  await openDashboard(page, longTrip());
  const showAll = strip(page).getByRole("button", { name: /^Show all \d+$/ });
  for (let visit = 0; visit < 2; visit++) {
    await expect(showAll).toBeVisible({ timeout: 15_000 });
    await showAll.click();
    await strip(page).getByRole("link", { name: "Packed day Friday 12 February", exact: true }).click();
    await expectOpenedAt(page, "Friday 12 February");
    await view(page, "Dashboard").click();
  }
});

test("a link to a day opens it directly, and a refresh does not jump again", async ({ page }) => {
  await store(page, JSON.stringify(longTrip()));
  await page.goto("/planner#day-d20");
  await expectOpenedAt(page, "Thursday 4 February");

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.reload();
  await expect(day(page, "Thursday 4 February")).toBeAttached();
  await expect(page.locator(":focus")).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a link to a day that is gone opens the planner at the top", async ({ page }) => {
  await store(page, JSON.stringify(PLANNED_TRIP));
  await page.goto("/planner#day-gone");
  await expect(day(page, "Saturday 16 January")).toBeVisible();
  await expect(page).toHaveURL("/planner");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("fixing something in the planner removes its item", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectItems(page, [NO_HOTEL, PACKED, MISSING_TIME]);

  await view(page, "Planner").click();
  await button(day(page, "Sunday 17 January"), "I'm staying here").click();
  await view(page, "Dashboard").click();
  await expectItems(page, [PACKED, MISSING_TIME]);

  // The long drive to Stone Temple is what packs the day. Garden table then follows Palm Hostel.
  await view(page, "Planner").click();
  // By keyboard, because on desktop the mouse has to be over the card first.
  await button(page, "Delete Stone Temple").press("Enter");
  await button(page.getByRole("dialog", { name: "Delete Stone Temple?" }), "Delete").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await view(page, "Dashboard").click();
  await expectItems(page, [MISSING_TIME]);

  await view(page, "Planner").click();
  await page.getByRole("button", { name: /^Travel from Palm Hostel to Garden table: / }).click();
  const dialog = page.getByRole("dialog", { name: "Change travel" });
  await dialog.getByRole("textbox", { name: "Minutes" }).fill("25");
  await button(dialog, "Save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await view(page, "Dashboard").click();
  await expect(page.getByRole("region", { name: "Trip totals", exact: true })).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
});

test("the strip waits for every travel time, and then appears complete", async ({ page }) => {
  // Stopped, so the slow routes load only when the test moves the time on.
  await page.clock.install({ time: new Date(TODAY) });
  await page.clock.pauseAt(new Date(TODAY));
  const slow: Stop = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" };
  await openDashboard(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => (day.id === "d4" ? { ...day, stops: [slow] } : day)),
  });
  await expect(page.getByText("Travel times are loading", { exact: true })).toBeVisible();
  await expect(strip(page)).toHaveCount(0);

  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  await expectItems(page, [NO_HOTEL, "No hotel Night of Tuesday 19 January", PACKED, MISSING_TIME]);
});

test("a long list starts short, and can be opened and closed", async ({ page }) => {
  await openDashboard(page, longTrip());
  const showAll = strip(page).getByRole("button", { name: /^Show all \d+$/ });
  await expect(showAll).toBeVisible({ timeout: 15_000 });
  await expect(showAll).toHaveAttribute("aria-expanded", "false");
  await expect(items(page)).toHaveCount(6);
  const count = Number((await showAll.innerText()).replace("Show all ", ""));

  await showAll.press("Enter");
  const showFewer = button(strip(page), "Show fewer");
  await expect(showFewer).toBeFocused();
  await expect(showFewer).toHaveAttribute("aria-expanded", "true");
  await expect(items(page)).toHaveCount(count);

  await showFewer.press("Enter");
  await expect(showAll).toBeFocused();
  await expect(items(page)).toHaveCount(6);

  await showAll.click();
  await view(page, "Planner").click();
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
  await view(page, "Dashboard").click();
  await expect(items(page)).toHaveCount(6);
});

test("without a start date, the items name the day's number", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, startDate: undefined });
  await expectItems(page, [
    "No hotel Night of Day 2",
    "Packed day Day 5",
    "Travel time missing Day 5, to Garden table",
  ]);
});

test("a trip with nothing to fix has no strip", async ({ page }) => {
  const [firstDay] = PLANNED_TRIP.days;
  await openDashboard(page, {
    ...SAVED_TRIP,
    days: [firstDay, { id: "d2", stops: [] }],
  });
  await expect(page.getByText("Between all places", { exact: true })).toBeVisible();
  await expect(strip(page)).toHaveCount(0);
});

test("a long name wraps, and every item is big enough to tap at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const table: Stop = { id: "table", label: "Garden".repeat(20) };
  await openDashboard(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) =>
      day.id === "d5" ? { ...day, stops: [day.stops[0], table] } : day,
    ),
  });
  await expect(items(page)).toHaveCount(3);
  expect(await horizontalOverflow(page)).toBe(0);
  for (const item of await items(page).all()) {
    const box = await item.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(await item.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  }
});
