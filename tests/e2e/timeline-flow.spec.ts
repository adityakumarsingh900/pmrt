import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Stop, TripDoc } from "../../src/core/trip";
import {
  centreOf,
  collectErrors,
  horizontalOverflow,
  longTrip,
  placeCards,
  PLANNED_TRIP,
  SAVED_TRIP,
  savedTrip,
  store,
} from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.setViewportSize(PHONE);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const PHONE = { width: 360, height: 740 };
const DESKTOP = { width: 1280, height: 720 };
const DAY_1 = "Saturday 16 January";
const DAY_2 = "Sunday 17 January";

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });
const undoButton = (page: Page) => button(page.getByRole("banner"), "Undo");
const travel = (page: Page, from: string, to: string) =>
  page.getByRole("button", { name: new RegExp(`^Travel from ${from} to ${to}`) });

async function expectCards(page: Page, day: string, labels: string[]) {
  const cards = dayPanel(page, day).getByRole("button", { name: /^Edit / });
  await expect(cards).toHaveCount(labels.length);
  for (const [index, label] of labels.entries()) {
    await expect(cards.nth(index)).toHaveAccessibleName(`Edit ${label}`);
  }
}

/** Planned, with changed travel between the first two places, so its pop-up also offers a reset. */
const CHANGED_TRAVEL_TRIP: TripDoc = {
  ...PLANNED_TRIP,
  commutes: {
    "fake-goa-airport:fake-baga-beach": { mode: "DRIVE", customLabel: "Ferry", customMinutes: 90 },
  },
};

/** Opens the travel details and every pop-up in turn, and calls `check` for each. */
async function visitPopUps(page: Page, check: () => Promise<void>) {
  const dialog = page.getByRole("dialog");
  const firstCard = page.getByRole("button", { name: /^Edit / }).first();
  // Not one without a time, which has no details.
  const travelTime = page.getByRole("button", { name: /^Travel from .* min/ }).first();

  await travelTime.tap();
  const details = page.getByRole("group", { name: /^Travel from / });
  await expect(button(details, "Add a place here")).toBeVisible();
  await check();

  await button(details, "Change travel").tap();
  await dialog.getByRole("radio", { name: "Custom" }).check();
  await expect(dialog.getByRole("textbox", { name: "Hours" })).toBeVisible();
  await check();
  await button(dialog, "Cancel").tap();

  await firstCard.tap();
  await expect(dialog.getByRole("textbox", { name: "Note" })).toBeVisible();
  await check();
  await button(dialog, "Delete").tap();
  await expect(button(page, "Keep place")).toBeVisible();
  await check();
  await button(page, "Keep place").tap();
  await button(dialog, "Cancel").tap();

  await page.getByRole("button", { name: /^Add a place before / }).first().tap();
  await dialog.getByRole("combobox").fill("Hampi");
  const result = dialog.getByRole("option", { name: "Hampi" }).first();
  await expect(result).toBeVisible();
  await check();
  await result.tap();
  await expect(button(dialog, "Add place")).not.toHaveAttribute("aria-busy");
  await check();
  await button(dialog, "Back to search").tap();
  await button(dialog, "Add your own card").tap();
  await expect(button(dialog, "Add card")).toBeVisible();
  await check();
  await button(dialog, "Close").tap();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: /^Change dates and length: / }).tap();
  await dialog.getByRole("textbox", { name: "Number of days" }).fill("1");
  await check();
  await button(dialog, "Save").tap();
  await expect(button(dialog, "Move places")).toBeVisible();
  await check();
  await button(dialog, "Back").tap();
  await button(dialog, "Cancel").tap();
  await expect(dialog).toHaveCount(0);
}

/** Also behind an open pop-up. The view switch has links that look like buttons. */
async function expectLargeButtons(page: Page) {
  const small = await page.evaluate(() => {
    const controls = [...document.querySelectorAll("button, nav a")].filter((element) =>
      element.checkVisibility({ visibilityProperty: true }),
    );
    if (controls.length === 0) throw new Error("No buttons");
    return controls.flatMap((element) => {
      const { width, height } = element.getBoundingClientRect();
      // Layout can be off by a tiny fraction.
      if (width > 43.99 && height > 43.99) return [];
      return [`${element.ariaLabel ?? element.textContent}: ${width} x ${height}`];
    });
  });
  expect(small).toEqual([]);
}

test("every button is at least 44 px, also in the pop-ups", async ({ page }) => {
  await openPlanner(page, CHANGED_TRAVEL_TRIP);
  for (const action of ["Back to Sea View Hotel", "I'm staying here"]) {
    await expect(button(dayPanel(page, DAY_2), action)).toBeVisible();
  }
  await expect(travel(page, "Stone Temple", "Garden table")).toContainText("Add travel time");
  await expectLargeButtons(page);
  await visitPopUps(page, () => expectLargeButtons(page));

  // Breaks the changed travel.
  await button(page, "Move up Baga Beach").tap();
  await expect(button(page, "Close message")).toBeVisible();
  await expectLargeButtons(page);
});

const LONG = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch";

/** Every name, note and travel label is long, with and without spaces to wrap at. */
const LONG_NAMES_TRIP: TripDoc = {
  ...CHANGED_TRAVEL_TRIP,
  title: `${LONG} ${LONG}`,
  destination: { ...PLANNED_TRIP.destination, label: LONG },
  days: PLANNED_TRIP.days.map((day) => ({
    ...day,
    stops: day.stops.map((stop): Stop => ({
      ...stop,
      label: `${stop.label} ${LONG}`,
      note: `${LONG} and a long way round to the other side of the river`,
    })),
  })),
  commutes: {
    "fake-goa-airport:fake-baga-beach": { mode: "DRIVE", customLabel: LONG, customMinutes: 765 },
  },
};

async function expectNoSidewaysScrolling(page: Page) {
  expect(await horizontalOverflow(page)).toBe(0);
  const wide = await page.evaluate(() =>
    [...document.body.querySelectorAll("main *, dialog, dialog *")].flatMap((element) => {
      const name = `${element.tagName} ${element.className}`;
      const scrolls =
        element.scrollWidth > element.clientWidth &&
        ["auto", "scroll"].includes(getComputedStyle(element).overflowX);
      if (scrolls) return [`scrolls: ${name}`];
      const { left, right } = element.getBoundingClientRect();
      const sticksOut = left < 0 || right > document.documentElement.clientWidth;
      return sticksOut ? [`sticks out: ${name}`] : [];
    }),
  );
  expect(wide).toEqual([]);
}

for (const { what, trip } of [
  { what: "the planned trip", trip: CHANGED_TRAVEL_TRIP },
  { what: "the longest trip", trip: longTrip() },
  { what: "a trip with long names", trip: LONG_NAMES_TRIP },
]) {
  test(`nothing scrolls sideways on ${what}, also with a pop-up open`, async ({ page }) => {
    await openPlanner(page, trip);
    await expect(page.getByRole("button", { name: /^Travel from .*calculating$/ })).toHaveCount(0);
    await expectNoSidewaysScrolling(page);
    await visitPopUps(page, () => expectNoSidewaysScrolling(page));
  });
}

test("resizing to a phone and back changes nothing, and keeps an open pop-up and its text", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openPlanner(page, CHANGED_TRAVEL_TRIP);
  const expectSameTrip = async () => {
    expect(await savedTrip(page)).toEqual(CHANGED_TRAVEL_TRIP);
    await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
  };
  const resize = async (size: typeof PHONE, cardsOnBoard: number) => {
    await page.setViewportSize(size);
    await expect(placeCards(page)).toHaveCount(cardsOnBoard);
  };
  await resize(PHONE, 0);
  await expectSameTrip();
  await resize(DESKTOP, 10);
  await expectSameTrip();

  await button(page, "Edit Spice Farm").tap();
  const dialog = page.getByRole("dialog", { name: "Edit place" });
  const note = dialog.getByRole("textbox", { name: "Note" });
  await note.fill("Half typed");
  for (const [size, cardsOnBoard] of [
    [PHONE, 0],
    [DESKTOP, 10],
  ] as const) {
    await resize(size, cardsOnBoard);
    await expect(dialog).toBeVisible();
    await expect(note).toHaveValue("Half typed");
    await expectSameTrip();
  }
  await button(dialog, "Save").tap();
  expect((await savedTrip(page)).days[1].stops[1].note).toBe("Half typed");
});

test("the board shows a move made on the timeline, and can undo it", async ({ page }) => {
  await openPlanner(page);
  await button(page, "Move up Old Goa Church").tap();
  const moved = ["Goa Airport", "Baga Beach", "Fort Aguada", "Sea View Hotel", "Old Goa Church"];
  await expectCards(page, DAY_1, moved);

  await page.setViewportSize(DESKTOP);
  await expect(placeCards(dayPanel(page, DAY_1))).toHaveText(moved);
  await expect(placeCards(dayPanel(page, DAY_2))).toHaveText(["Spice Farm"]);
  await undoButton(page).tap();
  await expect(placeCards(dayPanel(page, DAY_1))).toHaveText(moved.slice(0, -1));
  await expect(placeCards(dayPanel(page, DAY_2))).toHaveText(["Old Goa Church", "Spice Farm"]);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("no element id appears twice at any size", async ({ page }) => {
  await openPlanner(page);
  await button(page, "Edit Spice Farm").tap();
  for (const width of [360, 767, 768, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(placeCards(page)).toHaveCount(width < 768 ? 0 : 10);
    const ids = await page.evaluate(() =>
      [...document.querySelectorAll("[id]")].map((element) => element.id),
    );
    expect(ids).toContain("stop-fake-spice-farm");
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  }
});

test("swiping on a card scrolls the page and moves nothing", async ({ page }) => {
  await openPlanner(page);
  const { x, y } = await centreOf(button(page, "Edit Baga Beach"));
  const session = await page.context().newCDPSession(page);
  await session.send("Input.synthesizeScrollGesture", {
    x,
    y,
    yDistance: -250,
    gestureSourceType: "touch",
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
});

test("a trip can be planned from start to end on a phone", async ({ page }) => {
  await openPlanner(page, SAVED_TRIP);
  const dialog = page.getByRole("dialog");
  for (const place of ["Baga Beach", "Sea View Hotel"]) {
    await button(page, `Add stop to ${DAY_1}`).tap();
    await dialog.getByRole("combobox").fill(place);
    await dialog.getByRole("option", { name: place }).first().tap();
    await button(dialog, "Add place").tap();
    await expect(button(page, `Edit ${place}`)).toBeFocused();
  }
  await expect(dayPanel(page, DAY_1)).toContainText("Staying at Sea View Hotel");

  await button(page, `Add stop to ${DAY_1}`).tap();
  await button(dialog, "Add your own card").tap();
  await dialog.getByRole("textbox", { name: "Name" }).fill("Aunt's house");
  await button(dialog, "Add card").tap();
  await expectCards(page, DAY_1, ["Baga Beach", "Sea View Hotel", "Aunt's house"]);

  const toHotel = travel(page, "Baga Beach", "Sea View Hotel");
  await expect(toHotel).toHaveAccessibleName(/: Drive, \d+ min/);
  await toHotel.tap();
  await button(page, "Change travel").tap();
  await dialog.getByRole("radio", { name: "Custom" }).check();
  await dialog.getByRole("textbox", { name: "Label" }).fill("Scooter");
  await dialog.getByRole("textbox", { name: "Minutes" }).fill("25");
  await button(dialog, "Save").tap();
  await expect(toHotel).toHaveAccessibleName(/: Scooter, 25 min$/);

  await button(page, "Move down Aunt's house").tap();
  await expectCards(page, DAY_1, ["Baga Beach", "Sea View Hotel"]);
  await expectCards(page, DAY_2, ["Aunt's house"]);

  await button(page, "Edit Aunt's house").tap();
  await dialog.getByRole("textbox", { name: "Note" }).fill("Bring sweets");
  await button(dialog, "Save").tap();
  await expect(dayPanel(page, DAY_2)).toContainText("Bring sweets");

  const planned = await savedTrip(page);
  await button(page, "Delete Baga Beach").tap();
  await button(dialog, "Delete").tap();
  await expectCards(page, DAY_1, ["Sea View Hotel"]);
  await expect(toHotel).toHaveCount(0);
  await undoButton(page).tap();

  // Kept by the undo, and by a refresh.
  const expectPlanned = async () => {
    await expectCards(page, DAY_1, ["Baga Beach", "Sea View Hotel"]);
    await expectCards(page, DAY_2, ["Aunt's house"]);
    await expect(dayPanel(page, DAY_2)).toContainText("Bring sweets");
    await expect(dayPanel(page, DAY_1)).toContainText("Staying at Sea View Hotel");
    await expect(toHotel).toHaveAccessibleName(/: Scooter, 25 min$/);
    expect(await savedTrip(page)).toEqual(planned);
  };
  await expectPlanned();
  await page.reload();
  await expectPlanned();
});

test("no clock times on the timeline or its pop-ups", async ({ page }) => {
  await openPlanner(page, CHANGED_TRAVEL_TRIP);
  await expect(travel(page, "Baga Beach", "Fort Aguada")).toContainText("11 min");
  await expect(page.getByRole("button", { name: /^Travel from .*calculating$/ })).toHaveCount(0);
  const expectNoClockTimes = async () => {
    expect(await page.locator("body").innerText()).not.toMatch(
      /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i,
    );
  };
  await expectNoClockTimes();
  await visitPopUps(page, expectNoClockTimes);
});
