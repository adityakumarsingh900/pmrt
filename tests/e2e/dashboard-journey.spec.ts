import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Commute, Stop, TripDoc } from "../../src/core/trip";
import { FAKE_DELAY_MS, FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { SLOW_PLACE_ID } from "../../src/providers/fake-places";
import {
  centreOf,
  collectErrors,
  dragCard,
  horizontalOverflow,
  longTrip,
  placeCards,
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

const DAY_1 = "Saturday 16 January";
const DAY_2 = "Sunday 17 January";
const DAY_3 = "Monday 18 January";
const DAY_4 = "Tuesday 19 January";
const DAY_5 = "Wednesday 20 January";

const section = (page: Page) => page.getByRole("region", { name: "Day by day", exact: true });
const day = (page: Page, name: string) =>
  section(page).getByRole("region", { name, exact: true });
/** Each has the travel to a stop, and the stop itself. */
const stops = (page: Page, name: string) => day(page, name).getByRole("listitem");
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

const AIRPORT: Stop = { id: "airport", placeId: "fake-goa-airport", label: "Goa Airport" };
const BEACH: Stop = { id: "beach", placeId: "fake-baga-beach", label: "Baga Beach" };
const FORT: Stop = { id: "fort", placeId: "fake-fort-aguada", label: "Fort Aguada" };

async function openDashboard(page: Page, trip: TripDoc) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  await expect(section(page)).toBeVisible();
}

/** A trip with these stops on each day, from 16 January. */
function tripWith(days: Stop[][], commutes: Record<string, Commute> = {}): TripDoc {
  return {
    ...SAVED_TRIP,
    days: days.map((stops, index) => ({ id: `d${index + 1}`, stops })),
    commutes,
  };
}

type ExpectedDay = {
  /** The lines of each stop: its travel, its name and its note. */
  stops: string[][];
  /** The pace, when there is one, and the travel. Absent on a day without stops. */
  total?: string[];
  stay: string;
};

async function expectDay(page: Page, name: string, { stops: lines, total, stay }: ExpectedDay) {
  await expect(stops(page, name)).toHaveCount(lines.length);
  for (const [index, texts] of lines.entries()) {
    await expect(stops(page, name).nth(index).getByRole("paragraph")).toHaveText(texts);
  }
  const [header, , footer] = await day(page, name).locator("> *").all();
  // Without the heading, only the pace and the travel are left.
  await expect(header.locator("> div > *")).toHaveText(total ?? []);
  await expect(footer.getByRole("paragraph")).toHaveText([stay]);
}

test("each day shows its stops, travel, pace, total and stay", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expect(section(page).getByRole("heading", { level: 3 })).toHaveCount(5);
  await expectDay(page, DAY_1, {
    stops: [
      ["Goa Airport"],
      ["Drive, 32 min", "Baga Beach"],
      ["Drive, 11 min", "Fort Aguada"],
      ["Drive, 9 min", "Sea View Hotel"],
    ],
    total: ["Balanced", "52 min travel"],
    stay: "Staying at Sea View Hotel",
  });
  await expectDay(page, DAY_2, {
    stops: [
      ["Day commute", "Drive, 26 min", "Old Goa Church"],
      ["Drive, 23 min", "Spice Farm"],
    ],
    total: ["Easy", "49 min travel"],
    stay: "No hotel yet",
  });
  await expectDay(page, DAY_3, {
    stops: [
      ["Day commute", "Drive, 1 hr 7 min", "Palolem Beach"],
      ["Drive, 1 min", "Palm Hostel"],
    ],
    total: ["Easy", "1 hr 8 min travel"],
    stay: "Staying at Palm Hostel",
  });
  await expectDay(page, DAY_4, { stops: [], stay: "Still at Palm Hostel" });
  await expect(day(page, DAY_4).getByText("No places yet", { exact: true })).toBeVisible();
  await expectDay(page, DAY_5, {
    stops: [
      ["Day commute", "Drive, 6 hr 39 min", "Stone Temple"],
      ["No time yet", "Garden table", "Dinner at Maria's"],
    ],
    total: ["Packed", "At least 6 hr 39 min travel"],
    stay: "Trip ends",
  });
});

test("without a start date, the days are numbered", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, startDate: undefined });
  await expect(section(page).getByRole("heading", { level: 3 })).toHaveText([
    "Day 1",
    "Day 2",
    "Day 3",
    "Day 4",
    "Day 5",
  ]);
});

test("the same place twice has no travel, and a custom label shows its time or that it has none", async ({
  page,
}) => {
  await openDashboard(
    page,
    tripWith([[AIRPORT, { ...AIRPORT, id: "again" }], [BEACH, FORT], []], {
      "again:beach": { mode: "DRIVE", customLabel: "Overnight ferry", customMinutes: 360 },
      "beach:fort": { mode: "DRIVE", customLabel: "Water taxi" },
    }),
  );
  await expectDay(page, DAY_1, {
    stops: [["Goa Airport"], ["Goa Airport"]],
    total: ["Easy", "No travel"],
    stay: "No hotel yet",
  });
  await expectDay(page, DAY_2, {
    stops: [
      ["Day commute", "Overnight ferry, 6 hr", "Baga Beach"],
      ["Water taxi, no time yet", "Fort Aguada"],
    ],
    total: ["Packed", "At least 6 hr travel"],
    stay: "No hotel yet",
  });
});

test("a day without any known travel time says so, and an empty first day has no hotel", async ({
  page,
}) => {
  await openDashboard(
    page,
    tripWith([[], [{ id: "cafe", label: "Cafe" }, { id: "garden", label: "Garden" }], [], []]),
  );
  await expectDay(page, DAY_1, { stops: [], stay: "No hotel yet" });
  await expectDay(page, DAY_2, {
    stops: [["Cafe"], ["No time yet", "Garden"]],
    total: ["Easy", "No travel times yet"],
    stay: "No hotel yet",
  });
  // Keeps the unconfirmed stay of the day before.
  await expectDay(page, DAY_3, { stops: [], stay: "No hotel yet" });
});

test("the travel times match the planner's", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  const legs = section(page).getByText(/^Drive, .*(min|hr)$/);
  await expect(legs).toHaveCount(8);
  const onDashboard = await legs.allTextContents();

  await view(page, "Planner").click();
  const connectors = page.getByRole("button", { name: /^Travel from .*Drive, / });
  await expect(connectors).toHaveCount(8);
  const names = await connectors.evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute("aria-label") ?? ""),
  );
  // Such as "Travel from A to B: day commute, Drive, 26 min, 17 km".
  expect(names.map((name) => name.replace(/^.*(Drive, [^,]+),.*$/, "$1"))).toEqual(onDashboard);
});

/** Moves the last card of day 1 to the start of day 2, by drag on desktop and by button on mobile. */
async function moveHotelToDay2(page: Page) {
  const moveDown = page.getByRole("button", { name: "Move down Sea View Hotel", exact: true });
  const edit = page.getByRole("button", { name: "Edit Sea View Hotel", exact: true });
  await expect(edit).toBeVisible();
  if (await moveDown.isVisible()) {
    await moveDown.click();
  } else {
    const gap = page.getByRole("button", { name: "Add a place before Old Goa Church" });
    await dragCard(page, placeCards(page).filter({ has: edit }), await centreOf(gap));
  }
  await expect(
    page.getByRole("region", { name: DAY_2, exact: true }).getByRole("button", { name: /^Edit / }),
  ).toHaveCount(3);
}

test("moving a card in the planner updates both days", async ({ page, isMobile }) => {
  // Both days are in view, and away from the edges where a drag scrolls.
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 1300 });
  await openDashboard(page, PLANNED_TRIP);
  await expect(day(page, DAY_1)).toContainText("52 min travel");

  await view(page, "Planner").click();
  await moveHotelToDay2(page);
  await view(page, "Dashboard").click();
  await expectDay(page, DAY_1, {
    stops: [["Goa Airport"], ["Drive, 32 min", "Baga Beach"], ["Drive, 11 min", "Fort Aguada"]],
    total: ["Easy", "43 min travel"],
    stay: "No hotel yet",
  });
  await expectDay(page, DAY_2, {
    stops: [
      ["Day commute", "Drive, 9 min", "Sea View Hotel"],
      ["Drive, 26 min", "Old Goa Church"],
      ["Drive, 23 min", "Spice Farm"],
    ],
    total: ["Easy", "58 min travel"],
    stay: "No hotel yet",
  });
});

test("a slow route holds up only its own leg and its day's total", async ({ page }) => {
  // Stopped, so the slow route loads only when the test moves the time on.
  await page.clock.install({ time: new Date(TODAY) });
  await page.clock.pauseAt(new Date(TODAY));
  const slow: Stop = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" };
  await openDashboard(page, tripWith([[AIRPORT, BEACH], [FORT, slow], []]));
  await page.clock.runFor(FAKE_DELAY_MS);

  await expectDay(page, DAY_1, {
    stops: [["Goa Airport"], ["Drive, 32 min", "Baga Beach"]],
    total: ["Easy", "32 min travel"],
    stay: "No hotel yet",
  });
  await expectDay(page, DAY_2, {
    stops: [
      ["Day commute", "Drive, 11 min", "Fort Aguada"],
      ["Drive, calculating", "Slow Lighthouse"],
    ],
    total: ["Adding up"],
    stay: "No hotel yet",
  });

  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  await expect(stops(page, DAY_2).last()).toContainText(/Drive, \d+ min/);
  await expect(day(page, DAY_2)).toContainText(/Easy\d+ min travel/);
});

test("nothing in the section is a button or a link", async ({ page }) => {
  await openDashboard(page, PLANNED_TRIP);
  await expect(day(page, DAY_5)).toContainText("At least");
  await expect(section(page).locator("a, button, input, [tabindex]")).toHaveCount(0);
});

/** How many elements are wider than the panel of their day. */
function partsOutside(panels: Locator) {
  return panels.evaluateAll(
    (sections) =>
      sections.flatMap((panel) => {
        const { left, right } = panel.getBoundingClientRect();
        return [...panel.querySelectorAll("*")].filter((part) => {
          const box = part.getBoundingClientRect();
          return box.left < left - 0.5 || box.right > right + 0.5;
        });
      }).length,
  );
}

for (const width of [360, 768, 1024, 1440]) {
  test(`long texts and 10 stops a day stay inside their day at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    const long = "Riverside".repeat(12);
    const trip = longTrip();
    const [first, second, ...rest] = trip.days[0].stops;
    await openDashboard(page, {
      ...trip,
      days: [
        {
          id: "d1",
          stops: [first, { ...second, label: long, note: long, stayConfirmed: true }, ...rest],
        },
        { id: "d2", stops: [{ id: "long", label: long, stayConfirmed: true }] },
        ...trip.days.slice(2, 4),
      ],
      commutes: { [`${first.id}:${second.id}`]: { mode: "DRIVE", customLabel: long } },
    });
    await expect(section(page).getByText("Adding up", { exact: true })).toHaveCount(0);
    await expect(stops(page, DAY_1)).toHaveCount(10);
    expect(await horizontalOverflow(page)).toBe(0);
    expect(await partsOutside(section(page).getByRole("region"))).toBe(0);
  });
}
