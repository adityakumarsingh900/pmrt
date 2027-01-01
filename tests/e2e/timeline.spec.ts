import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Stop, TripDoc } from "../../src/core/trip";
import { FAKE_DELAY_MS } from "../../src/providers/fake";
import { NO_ROUTE_PLACE_ID } from "../../src/providers/fake-places";
import {
  collectErrors,
  expectDays,
  horizontalOverflow,
  placeCards,
  PLANNED_TRIP,
  savedTrip,
  store,
} from "./helpers";

let errors: string[];

test.beforeEach(({ page }) => {
  errors = collectErrors(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const DAY_1 = "Saturday 16 January";
const DAY_2 = "Sunday 17 January";
const DAY_3 = "Monday 18 January";
const DAY_4 = "Tuesday 19 January"; // no places
const DAY_5 = "Wednesday 20 January";

const LONG = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch";

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });
const addStopBar = (page: Page, day: string) =>
  button(dayPanel(page, day), `Add stop to ${day}`);
/** The buttons that cover the cards of a day, in order. */
const cards = (page: Page, day: string) =>
  dayPanel(page, day).getByRole("button", { name: /^Edit / });
/** A card with the space above it. */
const item = (page: Page, label: string) =>
  page.getByRole("listitem").filter({ has: button(page, `Edit ${label}`) });
/** The travel buttons of a day, or the one that leads to a place. */
const travel = (within: Locator, to = "") =>
  within.getByRole("button", { name: new RegExp(`^Travel from .* to ${to}`) });
const details = (page: Page) => page.getByRole("group", { name: /^Travel from / });

async function expectCards(page: Page, day: string, labels: string[]) {
  const buttons = cards(page, day);
  await expect(buttons).toHaveCount(labels.length);
  for (const [index, label] of labels.entries()) {
    await expect(buttons.nth(index)).toHaveAccessibleName(`Edit ${label}`);
  }
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return box;
}

const PLACES = [
  ["Goa Airport", "Baga Beach", "Fort Aguada", "Sea View Hotel"],
  ["Old Goa Church", "Spice Farm"],
  ["Palolem Beach", "Palm Hostel"],
  [],
  ["Stone Temple", "Garden table"],
];
const STAYS = [
  "Staying at Sea View Hotel",
  "Where are you staying?",
  "Staying at Palm Hostel",
  "Still at Palm Hostel",
  "Trip ends",
];

for (const { what, trip, days } of [
  { what: "", trip: PLANNED_TRIP, days: [DAY_1, DAY_2, DAY_3, DAY_4, DAY_5] },
  {
    what: " without a start date",
    trip: { ...PLANNED_TRIP, startDate: undefined },
    days: ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"],
  },
]) {
  test(`a trip${what} shows its days, cards and stays in order`, async ({ page }) => {
    await openPlanner(page, trip);
    await expectDays(page, days);
    for (const [index, day] of days.entries()) {
      await expectCards(page, day, PLACES[index]);
      await expect(dayPanel(page, day)).toContainText(STAYS[index]);
      await expect(addStopBar(page, day)).toHaveText("Add stop");
    }
    await expect(item(page, "Garden table")).toContainText("Dinner at Maria's");

    // Below each other, and not in a row.
    const first = await boxOf(cards(page, days[0]).nth(0));
    const second = await boxOf(cards(page, days[0]).nth(1));
    expect(second.x).toBe(first.x);
    expect(second.y).toBeGreaterThan(first.y + first.height);
    expect(await horizontalOverflow(page)).toBe(0);
  });
}

test("the time and distance show between two cards", async ({ page }) => {
  await openPlanner(page);
  const button = travel(dayPanel(page, DAY_1), "Fort Aguada");
  await expect(button).toHaveAccessibleName(
    "Travel from Baga Beach to Fort Aguada: Drive, 11 min, 7.4 km",
  );
  await expect(button.getByText("11 min")).toBeVisible();
  await expect(button.getByText("7.4 km")).toBeVisible();
  const { y, height } = await boxOf(button);
  const above = await boxOf(cards(page, DAY_1).nth(1));
  const below = await boxOf(cards(page, DAY_1).nth(2));
  expect(y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(y + height).toBeLessThanOrEqual(below.y);
});

test("only a day's first card shows a day commute, and the trip's first place no travel", async ({
  page,
}) => {
  await openPlanner(page);
  // Four places.
  await expect(travel(dayPanel(page, DAY_1))).toHaveCount(3);
  await expect(travel(item(page, "Goa Airport"))).toHaveCount(0);
  await expect(page.getByText("Day commute")).toHaveCount(3);
  for (const [day, to] of [
    [DAY_2, "Old Goa Church"],
    [DAY_3, "Palolem Beach"],
    [DAY_5, "Stone Temple"],
  ]) {
    await expect(travel(dayPanel(page, day), to)).toContainText("Day commute");
  }
});

test("two cards of the same place show no travel", async ({ page }) => {
  const again: Stop = { id: "again", placeId: "fake-sea-view-hotel", label: "Hotel again" };
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) =>
      day.id === "d1" ? { ...day, stops: [...day.stops, again] } : day,
    ),
  });
  await expect(travel(item(page, "Sea View Hotel"))).toHaveCount(1);
  await expect(travel(item(page, "Hotel again"))).toHaveCount(0);
  await expect(button(page, "Add a place before Hotel again")).toBeVisible();
});

test("tapping a card opens the edit pop-up, also beside its name", async ({ page }) => {
  await openPlanner(page);
  const dialog = page.getByRole("dialog", { name: "Edit place" });
  await cards(page, DAY_2).first().tap();
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("Old Goa Church");
  await dialog.getByRole("textbox", { name: "Name" }).fill("The old church");
  await button(dialog, "Save").tap();
  await expectCards(page, DAY_2, ["The old church", "Spice Farm"]);
  await expect(cards(page, DAY_2).first()).toBeFocused();

  // On a narrow phone, the space left of the buttons belongs to the card too.
  await page.setViewportSize({ width: 360, height: 740 });
  const moveUp = button(page, "Move up Spice Farm");
  await moveUp.scrollIntoViewIfNeeded();
  const { x, y, height } = await boxOf(moveUp);
  await page.touchscreen.tap(x - 40, y + height / 2);
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("Spice Farm");
});

test("delete asks first, then focuses the next card or the bar of an empty day", async ({
  page,
}) => {
  await openPlanner(page);
  await button(page, "Delete Old Goa Church").tap();
  const dialog = page.getByRole("dialog", { name: "Delete Old Goa Church?" });
  await expect(dialog).toContainText(DAY_2);
  await button(dialog, "Keep place").tap();
  await expectCards(page, DAY_2, ["Old Goa Church", "Spice Farm"]);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);

  await button(page, "Delete Old Goa Church").tap();
  await button(dialog, "Delete").tap();
  await expectCards(page, DAY_2, ["Spice Farm"]);
  await expect(cards(page, DAY_2).first()).toBeFocused();

  await button(page, "Delete Spice Farm").tap();
  await button(page.getByRole("dialog"), "Delete").tap();
  await expectCards(page, DAY_2, []);
  await expect(addStopBar(page, DAY_2)).toBeFocused();
  await expect(addStopBar(page, DAY_2)).toBeInViewport({ ratio: 1 });
});

for (const { where, day, opener, expected, index } of [
  {
    where: "before the trip's first card",
    day: DAY_1,
    opener: "Add a place before Goa Airport",
    expected: ["Hampi", ...PLACES[0]],
    index: 0,
  },
  {
    where: "between two cards",
    day: DAY_2,
    opener: "Add a place before Spice Farm",
    expected: ["Old Goa Church", "Hampi", "Spice Farm"],
    index: 1,
  },
  {
    where: "at the end of a day",
    day: DAY_2,
    opener: `Add stop to ${DAY_2}`,
    expected: ["Old Goa Church", "Spice Farm", "Hampi"],
    index: 2,
  },
  {
    where: "on an empty day",
    day: DAY_4,
    opener: `Add stop to ${DAY_4}`,
    expected: ["Hampi"],
    index: 0,
  },
]) {
  test(`a place added ${where} lands there and gets focus`, async ({ page }) => {
    await openPlanner(page);
    await button(dayPanel(page, day), opener).tap();
    const dialog = page.getByRole("dialog", { name: `Add a place to ${day}`, exact: true });
    await dialog.getByRole("combobox", { name: "Search for a place" }).fill("Hampi");
    await dialog.getByRole("option", { name: "Hampi" }).first().tap();
    await button(dialog, "Add place").tap();

    await expectCards(page, day, expected);
    await expect(cards(page, day).nth(index)).toBeFocused();
    await expect(cards(page, day).nth(index)).toBeInViewport({ ratio: 1 });
    await page.reload();
    await expectCards(page, day, expected);
  });
}

test("one tap on a travel time opens its details fully in view", async ({ page }) => {
  await openPlanner(page);
  const opener = travel(dayPanel(page, DAY_1), "Fort Aguada");
  await expect(opener).toContainText("11 min");
  await opener.tap();
  await expect(details(page)).toBeInViewport({ ratio: 1 });
  await expect(button(details(page), "Add a place here")).toBeVisible();
  await button(details(page), "Change travel").tap();
  await expect(page.getByRole("dialog", { name: "Change travel" })).toBeVisible();
});

test("Add travel time opens the travel pop-up", async ({ page }) => {
  const island: Stop = { id: "island", placeId: NO_ROUTE_PLACE_ID, label: "Remote Island" };
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => (day.id === "d4" ? { ...day, stops: [island] } : day)),
  });
  // A place without a route, and a custom card.
  for (const [day, to] of [
    [DAY_4, "Remote Island"],
    [DAY_5, "Garden table"],
  ]) {
    const opener = travel(dayPanel(page, day), to);
    await expect(opener).toContainText("Add travel time");
    await opener.tap();
    const dialog = page.getByRole("dialog", { name: "Change travel" });
    await expect(dialog).toContainText(`to ${to}`);
    await button(dialog, "Cancel").tap();
    await expect(opener).toBeFocused();
  }
});

for (const { action, stay, places } of [
  {
    action: "Back to Sea View Hotel",
    stay: "Staying at Sea View Hotel",
    places: ["Old Goa Church", "Spice Farm", "Sea View Hotel"],
  },
  {
    action: "I'm staying here",
    stay: "Staying at Spice Farm",
    places: ["Old Goa Church", "Spice Farm"],
  },
]) {
  test(`the stay action "${action}" works and is saved`, async ({ page }) => {
    await openPlanner(page);
    await button(dayPanel(page, DAY_2), action).tap();
    await expect(page.locator(":focus")).toHaveText(stay);
    await expectCards(page, DAY_2, places);
    await page.reload();
    await expect(dayPanel(page, DAY_2)).toContainText(stay);
    await expectCards(page, DAY_2, places);
  });
}

test("long texts do not make a narrow page scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const hotel: Stop = {
    id: "long",
    placeId: "fake-sea-view-hotel",
    label: `${LONG} Hotel`,
    note: `${LONG} ${LONG}`,
    isLodging: true,
  };
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => (day.id === "d1" ? { ...day, stops: [hotel] } : day)),
    commutes: {
      "long:fake-old-goa-church": { mode: "DRIVE", customLabel: LONG, customMinutes: 765 },
    },
  });
  await expect(dayPanel(page, DAY_1)).toContainText(`Staying at ${LONG} Hotel`);
  await expect(button(page, `Back to ${LONG} Hotel`)).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);

  // The label is cut off, and the time still shows in full.
  const connector = travel(dayPanel(page, DAY_2), "Old Goa Church");
  const time = connector.getByText("12 hr 45 min");
  await expect(time).toBeVisible();
  expect(await time.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  const { x, width } = await boxOf(connector);
  const add = await boxOf(button(page, "Add a place before Old Goa Church"));
  expect(x + width).toBeLessThanOrEqual(add.x);

  // Nothing sticks out of the panels either.
  for (const day of [DAY_1, DAY_2]) {
    const overflow = await dayPanel(page, day).evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("a card whose photo does not load shows its name at the start", async ({ page }) => {
  await page.route("**/_next/image**", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed");
  const stops: Stop[] = [{ id: "hampi", placeId: "fake-hampi", label: "Hampi" }];
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => (day.id === "d1" ? { ...day, stops } : day)),
  });
  await failed;
  await expect(item(page, "Hampi").locator("img")).toHaveCount(0);
  const name = await boxOf(item(page, "Hampi").getByText("Hampi"));
  const card = await boxOf(cards(page, DAY_1).first());
  expect(name.x - card.x).toBeLessThan(20);
  // The browser reports the blocked photo.
  errors = errors.filter((text) => !text.includes("Failed to load resource"));
});

for (const width of [360, 412]) {
  test(`photos that arrive late do not move the page at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    // Time stands still, so the photos wait for the test.
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
    await openPlanner(page);
    const photos = page.getByRole("listitem").locator("img");
    await expect(cards(page, DAY_5)).toHaveCount(2);
    await expect(photos).toHaveCount(0);
    const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await pageHeight();
    await page.clock.runFor(FAKE_DELAY_MS);
    await expect(photos).toHaveCount(9);
    expect(await pageHeight()).toBe(before);
  });
}

test("the board shows from 768 px, and resizing keeps an open pop-up and its text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 767, height: 800 });
  await openPlanner(page);
  await expect(addStopBar(page, DAY_1)).toBeVisible();
  await expect(placeCards(page)).toHaveCount(0);

  await cards(page, DAY_2).first().tap();
  const name = page.getByRole("dialog").getByRole("textbox", { name: "Name" });
  await name.fill("Half typed");
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(placeCards(page)).toHaveCount(10);
  await expect(addStopBar(page, DAY_1)).toHaveCount(0);
  await expect(name).toHaveValue("Half typed");

  await page.setViewportSize({ width: 767, height: 800 });
  await expect(placeCards(page)).toHaveCount(0);
  await expect(name).toHaveValue("Half typed");
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});
