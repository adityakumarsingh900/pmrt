import { expect, test, type Locator, type Page } from "@playwright/test";
import { MAX_DAYS, type Stop, type TripDoc } from "../../src/core/trip";
import { FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { SLOW_PLACE_ID } from "../../src/providers/fake-places";
import { collectErrors, horizontalOverflow, PLANNED_TRIP, SAVED_TRIP, store, TODAY } from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const section = (page: Page) => page.getByRole("region", { name: "Stays", exact: true });
const nights = (page: Page) =>
  section(page).getByRole("list", { name: "Nights", exact: true }).getByRole("listitem");
const cards = (page: Page) =>
  section(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3 }) });
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

const SEA_VIEW: Stop = {
  id: "sea-view",
  placeId: "fake-sea-view-hotel",
  label: "Sea View Hotel",
  isLodging: true,
};
const PALM_HOSTEL: Stop = {
  id: "palm-hostel",
  placeId: "fake-palm-hostel",
  label: "Palm Hostel",
  isLodging: true,
};

async function openDashboard(page: Page, trip: TripDoc) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Trip totals", exact: true })).toBeVisible();
}

/** A trip with these stops on each day, from 16 January. */
function tripWith(days: Stop[][]): TripDoc {
  return { ...SAVED_TRIP, days: days.map((stops, index) => ({ id: `d${index + 1}`, stops })) };
}

/** What a screen reader gets: the bar without its `aria-hidden` parts. */
async function expectNights(page: Page, texts: string[]) {
  await expect(nights(page).locator(".sr-only")).toHaveText(texts);
  await expect(nights(page).locator("> :not(.sr-only):not([aria-hidden=true])")).toHaveCount(0);
}

/** The paragraphs of each card, below its name. */
async function expectCards(page: Page, expected: { name: string; lines: string[] }[]) {
  await expect(cards(page)).toHaveCount(expected.length);
  for (const [index, { name, lines }] of expected.entries()) {
    const card = cards(page).nth(index);
    await expect(card.getByRole("heading", { level: 3 })).toHaveText(name);
    await expect(card.getByRole("paragraph")).toHaveText(lines);
  }
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return box;
}

test("the bar and the cards show the stays, and the gap between them", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expectNights(page, [
    "Sea View Hotel, 16 to 17 January, 1 night",
    "No hotel, 17 to 18 January, 1 night",
    "Palm Hostel, 18 to 20 January, 2 nights",
  ]);
  await expectCards(page, [
    {
      name: "Sea View Hotel",
      lines: ["Calangute, Goa, India", "16 to 17 January, 1 night", "Next: no hotel yet"],
    },
    { name: "Palm Hostel", lines: ["Palolem, Goa, India", "18 to 20 January, 2 nights"] },
  ]);
});

test("each block is as wide as its nights", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expect(nights(page)).toHaveCount(3);
  const [first, gap, last] = await Promise.all([0, 1, 2].map((index) => boxOf(nights(page).nth(index))));
  // A block of two nights also covers the space between them.
  const space = gap.x - (first.x + first.width);
  const perNight = first.width + space;
  expect(Math.abs(gap.width + space - perNight)).toBeLessThanOrEqual(2);
  expect(Math.abs(last.width + space - 2 * perNight)).toBeLessThanOrEqual(2);
});

test("the next stay is named", async ({ page }) => {
  await openDashboard(page, tripWith([[SEA_VIEW], [PALM_HOSTEL], []]));
  await expect(cards(page).first()).toContainText("Next: Palm Hostel");
  await expect(cards(page).last()).not.toContainText("Next:");
});

test("without a start date, the stays name the day's number", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, startDate: undefined });
  await expectNights(page, [
    "Sea View Hotel, Day 1 to Day 2, 1 night",
    "No hotel, Day 2 to Day 3, 1 night",
    "Palm Hostel, Day 3 to Day 5, 2 nights",
  ]);
  await expect(cards(page).last()).toContainText("Day 3 to Day 5, 2 nights");
  await expect(nights(page).last().getByText("Day 3", { exact: true })).toBeVisible();
});

test("returning to a hotel gives a second card", async ({ page }) => {
  await openDashboard(page, tripWith([[SEA_VIEW], [PALM_HOSTEL], [{ ...SEA_VIEW, id: "again" }], []]));
  await expect(cards(page).getByRole("heading")).toHaveText([
    "Sea View Hotel",
    "Palm Hostel",
    "Sea View Hotel",
  ]);
});

test("a custom card confirmed as a stay has no address", async ({ page }) => {
  await openDashboard(page, tripWith([[{ id: "friend", label: "Friend's house", stayConfirmed: true }], []]));
  await expectCards(page, [{ name: "Friend's house", lines: ["16 to 17 January, 1 night"] }]);
});

test("a trip without any stay shows only the bar", async ({ page }) => {
  await openDashboard(page, tripWith([[{ id: "cafe", label: "Cafe" }], [], []]));
  await expectNights(page, ["No hotel, 16 to 18 January, 2 nights"]);
  await expect(cards(page)).toHaveCount(0);
});

test("a one-day trip has no stays", async ({ page }) => {
  await openDashboard(page, tripWith([[SEA_VIEW]]));
  await expect(section(page)).toHaveCount(0);
});

test("a card keeps its height when its address and photo arrive", async ({ page }) => {
  // Stopped, so the slow place loads only when the test moves the time on.
  await page.clock.install({ time: new Date(TODAY) });
  await page.clock.pauseAt(new Date(TODAY));
  const slow: Stop = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse", stayConfirmed: true };
  await openDashboard(page, tripWith([[slow], []]));
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).locator("img")).toHaveCount(0);
  const { height } = await boxOf(cards(page));

  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  await expect(cards(page)).toContainText("Slow routes, Goa, India");
  await expect(cards(page).locator("img")).toHaveCount(1);
  expect((await boxOf(cards(page))).height).toBe(height);
});

for (const { what, label } of [
  { what: "long names", label: "Grand Riverside Palace Hotel" },
  { what: "long names without spaces", label: "Riverside".repeat(10) },
]) {
  test(`a different stay each night of the longest trip fits at 360 px, with ${what}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openDashboard(
      page,
      tripWith(
        Array.from({ length: MAX_DAYS }, (_, day) => [
          { id: `s${day}`, label: `${label} ${day + 1}`, stayConfirmed: true },
        ]),
      ),
    );
    await expect(nights(page)).toHaveCount(MAX_DAYS - 1);
    expect(await horizontalOverflow(page)).toBe(0);
    await expectTextInside(page);
  });
}

test("a long name is cut off and does not widen its block", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const long: Stop = { ...SEA_VIEW, label: "Riverside".repeat(10) };
  await openDashboard(page, tripWith([[long], [PALM_HOSTEL], [], []]));
  await expect(nights(page)).toHaveCount(2);
  const [first, second] = await Promise.all([0, 1].map((index) => boxOf(nights(page).nth(index))));
  expect(second.width).toBeGreaterThan(1.9 * first.width);
  await expect(nights(page).first().getByText(long.label, { exact: true })).toBeVisible();
  await expectTextInside(page);
  expect(await horizontalOverflow(page)).toBe(0);
});

/** No visible part of a block is wider than the block. */
async function expectTextInside(page: Page) {
  const outside = await nights(page).evaluateAll(
    (items) =>
      items.filter((item) => {
        const { left, right } = item.getBoundingClientRect();
        return [...item.querySelectorAll("[aria-hidden], [aria-hidden] *")].some((part) => {
          const box = part.getBoundingClientRect();
          return box.width > 0 && (box.left < left - 0.5 || box.right > right + 0.5);
        });
      }).length,
  );
  expect(outside).toBe(0);
}

test("changing a stay in the planner updates the bar and the cards", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expect(cards(page)).toHaveCount(2);

  await view(page, "Planner").click();
  await page
    .getByRole("region", { name: "Sunday 17 January", exact: true })
    .getByRole("button", { name: "Back to Sea View Hotel", exact: true })
    .click();
  await view(page, "Dashboard").click();
  await expectNights(page, [
    "Sea View Hotel, 16 to 18 January, 2 nights",
    "Palm Hostel, 18 to 20 January, 2 nights",
  ]);
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).first()).toContainText("16 to 18 January, 2 nights");
  await expect(cards(page).first()).toContainText("Next: Palm Hostel");
});
