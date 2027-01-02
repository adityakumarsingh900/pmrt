import { expect, test, type Locator, type Page } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import { createDefaultChecklist } from "../../src/core/checklist";
import type { TripDoc } from "../../src/core/trip";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
  moveHotelToDay2,
  PLANNED_TRIP,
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

const section = (within: Page | Locator, name: string) =>
  within.getByRole("region", { name, exact: true });
const needsALook = (page: Page) => section(page, "Needs a look").getByRole("link");
const nights = (page: Page) =>
  section(page, "Stays").getByRole("list", { name: "Nights", exact: true }).getByRole("listitem");
const journeyDay = (page: Page, name: string) => section(section(page, "Day by day"), name);
const notes = (page: Page) => page.getByRole("textbox", { name: "Trip notes", exact: true });
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

/** With the default checklist, whose ids are "item-1" to "item-12". */
function fullTrip(): TripDoc {
  let count = 0;
  return { ...PLANNED_TRIP, checklist: createDefaultChecklist(() => `item-${++count}`) };
}

async function openDashboard(page: Page, trip: TripDoc) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  // The last section to appear, once every travel time has loaded.
  await expect(section(page, "Needs a look")).toBeVisible({ timeout: 15_000 });
}

test("the sections are in order", async ({ page }) => {
  await openDashboard(page, fullTrip());
  const sections = [
    ...["Trip totals", "Needs a look", "Stays", "Day by day", "Packing checklist", "Trip notes"].map(
      (name) => section(page, name),
    ),
    page.getByText("Photos from Wikimedia Commons, cropped:"),
  ];
  for (const [index, next] of sections.entries()) {
    await expect(next).toBeVisible();
    if (index === 0) continue;
    const previous = sections[index - 1];
    const isAfter = await next.evaluate(
      (element, other) =>
        Boolean(other && other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING),
      await previous.elementHandle(),
    );
    expect(isAfter).toBe(true);
    // Equal for the checklist and the notes, which are side by side on desktop.
    const [top, previousTop] = [await next.boundingBox(), await previous.boundingBox()].map(
      (box) => box?.y ?? NaN,
    );
    expect(top).toBeGreaterThanOrEqual(previousTop);
  }
});

type Expected = {
  stays: string;
  needsALook: string[];
  nights: string[];
  days: [name: string, travel: string, stay: string][];
};

const BEFORE: Expected = {
  stays: "2",
  needsALook: [
    "No hotel Night of Sunday 17 January",
    "Packed day Wednesday 20 January",
    "Travel time missing Wednesday 20 January, to Garden table",
  ],
  nights: [
    "Sea View Hotel, 16 to 17 January, 1 night",
    "No hotel, 17 to 18 January, 1 night",
    "Palm Hostel, 18 to 20 January, 2 nights",
  ],
  days: [
    ["Saturday 16 January", "52 min travel", "Staying at Sea View Hotel"],
    ["Sunday 17 January", "49 min travel", "No hotel yet"],
  ],
};

/** With Sea View Hotel moved from the end of day 1 to the start of day 2. */
const AFTER: Expected = {
  stays: "1",
  needsALook: ["No hotel Night of Saturday 16 January", ...BEFORE.needsALook],
  nights: ["No hotel, 16 to 18 January, 2 nights", "Palm Hostel, 18 to 20 January, 2 nights"],
  days: [
    ["Saturday 16 January", "43 min travel", "No hotel yet"],
    ["Sunday 17 January", "58 min travel", "No hotel yet"],
  ],
};

async function expectSections(page: Page, expected: Expected) {
  await expect(needsALook(page)).toHaveCount(expected.needsALook.length);
  for (const [index, name] of expected.needsALook.entries()) {
    await expect(needsALook(page).nth(index)).toHaveAccessibleName(name);
  }
  const stays = section(page, "Trip totals")
    .locator("dl > div")
    .filter({ has: page.getByText("Stays", { exact: true }) });
  await expect(stays.getByRole("definition")).toHaveText(expected.stays);
  await expect(nights(page).locator(".sr-only")).toHaveText(expected.nights);
  for (const [name, travel, stay] of expected.days) {
    await expect(journeyDay(page, name)).toContainText(travel);
    await expect(journeyDay(page, name)).toContainText(stay);
  }
}

test("a move in the planner shows in every section, and Undo restores them all", async ({
  page,
  isMobile,
}) => {
  // Both days are in view, and away from the edges where a drag scrolls.
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 1300 });
  await openDashboard(page, fullTrip());
  await expectSections(page, BEFORE);

  await view(page, "Planner").click();
  await moveHotelToDay2(page);
  await view(page, "Dashboard").click();
  await expectSections(page, AFTER);

  await view(page, "Planner").click();
  await page.getByRole("banner").getByRole("button", { name: "Undo", exact: true }).click();
  await view(page, "Dashboard").click();
  await expectSections(page, BEFORE);
});

test("a refresh keeps every section, and the saved trip gets no new fields", async ({ page }) => {
  const trip = fullTrip();
  const passport = page.getByRole("checkbox", { name: "ID or passport", exact: true });
  await openDashboard(page, trip);
  await passport.check();
  await notes(page).fill("Carry cash");
  const expected: TripDoc = {
    ...trip,
    checklist: trip.checklist.map((item) => (item.id === "item-1" ? { ...item, done: true } : item)),
    notes: "Carry cash",
  };
  expect(await savedTrip(page)).toStrictEqual(expected);

  await page.reload();
  await expectSections(page, BEFORE);
  await expect(passport).toBeChecked();
  await expect(notes(page)).toHaveValue("Carry cash");
  expect(await savedTrip(page)).toStrictEqual(expected);
});

const WEEKDAY_OR_MONTH =
  /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/i;

test("a trip without a start date shows no weekday or month", async ({ page }) => {
  await openDashboard(page, { ...fullTrip(), startDate: undefined });
  await expect(page.getByRole("banner").getByText("Goa, 5 days", { exact: true })).toBeVisible();
  // A credited photo can have a month in its title.
  const text = Object.values(PHOTOS).reduce(
    (rest, { title }) => rest.replaceAll(title, ""),
    await page.locator("body").innerText(),
  );
  expect(text).toContain("Day 5");
  expect(text).not.toMatch(WEEKDAY_OR_MONTH);
});

test("there are no clock times", async ({ page }) => {
  await openDashboard(page, fullTrip());
  expect(await page.locator("body").innerText()).not.toMatch(
    /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i,
  );
});

for (const width of [360, 768]) {
  test(`the longest trip with long texts does not scroll sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    const long = "Riverside".repeat(12);
    const trip = longTrip();
    await openDashboard(page, {
      ...trip,
      title: long,
      days: trip.days.map((day, index) => ({
        ...day,
        stops: day.stops.map((stop) => ({ ...stop, label: `${long} ${index}`, note: long })),
      })),
      checklist: fullTrip().checklist.map((item) => ({ ...item, label: long })),
      notes: long,
    });
    await section(page, "Needs a look").getByRole("button", { name: /^Show all \d+$/ }).click();
    expect(await horizontalOverflow(page)).toBe(0);
  });
}

/** The name of the focused element, or `null` when nothing in the page has focus. */
const focusedName = (page: Page) =>
  page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    const labelledBy = element.getAttribute("aria-labelledby");
    const label = element instanceof HTMLInputElement ? element.labels?.[0] : undefined;
    const source = (labelledBy && document.getElementById(labelledBy)) || label || element;
    return (element.getAttribute("aria-label") ?? source.textContent ?? "").trim();
  });

test("Tab reaches every control in reading order, and skips the stays and the journey", async ({
  page,
}) => {
  const trip = fullTrip();
  await openDashboard(page, trip);
  const categories = [...new Set(trip.checklist.map(({ category }) => category))];
  const expected = [
    "Planner",
    "Dashboard",
    ...BEFORE.needsALook,
    "Reset list",
    ...categories.flatMap((category) => [
      ...trip.checklist
        .filter((item) => item.category === category)
        .flatMap(({ label }) => [label, `Remove ${label}`]),
      `Add item to ${category}`,
    ]),
    "Trip notes",
    Object.values(PHOTOS)[0].title,
  ];
  const reached: (string | null)[] = [];
  while (reached.length < expected.length) {
    await page.keyboard.press("Tab");
    reached.push(await focusedName(page));
  }
  expect(reached).toEqual(expected);
});

test("every control is big enough to tap", async ({ page, isMobile }) => {
  test.skip(!isMobile, "With a mouse, controls can be smaller.");
  await openDashboard(page, fullTrip());
  // Without the photo credits, whose links are part of a sentence.
  const controls = page.locator("header, main section").locator("a:visible, button:visible, textarea:visible, label:visible");
  const sizes = await controls.evaluateAll((elements) =>
    elements.map((element) => ({
      name: element.getAttribute("aria-label") ?? element.textContent,
      height: element.getBoundingClientRect().height,
    })),
  );
  // 2 views, 3 items to look at, the reset, 12 items with a remove button, 6 "Add item" and the notes.
  expect(sizes).toHaveLength(2 + 3 + 1 + 2 * 12 + 6 + 1);
  expect(sizes.filter(({ height }) => height < 44)).toEqual([]);
});
