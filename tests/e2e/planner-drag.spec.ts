import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { MESSAGE_MS } from "../../src/components/planner/travel-removed-message";
import type { Stop, TripDoc } from "../../src/core/trip";
import { FAKE_DELAY_MS, FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { SLOW_PLACE_ID } from "../../src/providers/fake-places";
import {
  centreOf,
  collectErrors,
  dragCard,
  longTrip,
  placeCards,
  PLANNED_TRIP,
  savedTrip,
  store,
} from "./helpers";

let errors: string[];

// Every day and gap used here is in view, and away from the edges where a drag scrolls.
test.use({ viewport: { width: 1440, height: 1300 } });

test.beforeEach(({ page }) => {
  errors = collectErrors(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const DAY_1 = "Saturday 16 January";
const DAY_2 = "Sunday 17 January";
const DAY_3 = "Monday 18 January";
const DAY_4 = "Tuesday 19 January";

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, label: string) =>
  placeCards(page).filter({ has: page.getByRole("button", { name: `Edit ${label}` }) });
const gapBefore = (page: Page, label: string) =>
  page.getByRole("button", { name: `Add a place before ${label}` });
const gapAtEnd = (page: Page, day: string) =>
  dayPanel(page, day).getByRole("button", { name: "Add a place at the end" });
const dropLine = (page: Page) => page.locator("[data-drop-line]");
const undoButton = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Undo", exact: true });
/** The travel buttons of a day, or those that lead to one place. */
const travel = (page: Page, day: string, to = "") =>
  dayPanel(page, day).getByRole("button", { name: new RegExp(`^Travel from .* to ${to}`) });

async function savedDay(page: Page, dayId: string) {
  const trip = await savedTrip(page);
  return trip.days.find((day) => day.id === dayId)?.stops.map(({ label }) => label);
}

/** On the page and in the saved trip. */
async function expectPlaces(page: Page, day: string, dayId: string, labels: string[]) {
  await expect(placeCards(dayPanel(page, day))).toHaveText(labels);
  expect(await savedDay(page, dayId)).toEqual(labels);
}

/** After a drag or a press that must not change the trip. */
async function expectNothingMoved(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await expect(dropLine(page)).toHaveCount(0);
  expect(await savedTrip(page)).toEqual(trip);
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
}

test("a card moves to the right and to the left within its day", async ({ page }) => {
  await openPlanner(page);
  await dragCard(page, card(page, "Goa Airport"), await centreOf(gapBefore(page, "Fort Aguada")));
  await expectPlaces(page, DAY_1, "d1", [
    "Baga Beach",
    "Goa Airport",
    "Fort Aguada",
    "Sea View Hotel",
  ]);

  await dragCard(page, card(page, "Fort Aguada"), await centreOf(gapBefore(page, "Baga Beach")));
  await expectPlaces(page, DAY_1, "d1", [
    "Fort Aguada",
    "Baga Beach",
    "Goa Airport",
    "Sea View Hotel",
  ]);
});

const TARGETS: { where: string; gap: (page: Page) => Locator; places: string[] }[] = [
  {
    where: "start",
    gap: (page) => gapBefore(page, "Palolem Beach"),
    places: ["Spice Farm", "Palolem Beach", "Palm Hostel"],
  },
  {
    where: "middle",
    gap: (page) => gapBefore(page, "Palm Hostel"),
    places: ["Palolem Beach", "Spice Farm", "Palm Hostel"],
  },
  {
    where: "end",
    gap: (page) => gapAtEnd(page, DAY_3),
    places: ["Palolem Beach", "Palm Hostel", "Spice Farm"],
  },
];

for (const { where, gap, places } of TARGETS) {
  test(`a card moves to the ${where} of another day`, async ({ page }) => {
    await openPlanner(page);
    await dragCard(page, card(page, "Spice Farm"), await centreOf(gap(page)));
    await expectPlaces(page, DAY_3, "d3", places);
    await expectPlaces(page, DAY_2, "d2", ["Old Goa Church"]);
  });
}

test("a card moves to an empty day, which shows where it lands", async ({ page }) => {
  await openPlanner(page);
  const addButton = dayPanel(page, DAY_4).getByRole("button", { name: "Add a place" });
  // Far to the right of the button, because the day's whole row accepts cards.
  const { x, y } = await centreOf(addButton);
  await dragCard(page, card(page, "Spice Farm"), { x: x + 600, y }, { release: false });
  await expect(dropLine(page)).toHaveCount(1);
  expect(await centreOf(dropLine(page))).toEqual({ x, y });

  await page.mouse.up();
  await expect(dropLine(page)).toHaveCount(0);
  await expectPlaces(page, DAY_4, "d4", ["Spice Farm"]);
  await expectPlaces(page, DAY_2, "d2", ["Old Goa Church"]);
});

test("a line marks the gap under the pointer, as tall as a card", async ({ page }) => {
  await openPlanner(page);
  const dragged = card(page, "Spice Farm");
  const before = await dragged.boundingBox();
  const gap = await centreOf(gapBefore(page, "Palm Hostel"));
  // Over the card beside the gap, which is still nearer to this gap than to the next one.
  await dragCard(page, dragged, { x: gap.x + 80, y: gap.y }, { release: false });

  await expect(dropLine(page)).toHaveCount(1);
  expect((await centreOf(dropLine(page))).x).toBeCloseTo(gap.x, 0);
  const line = await dropLine(page).boundingBox();
  const neighbour = await card(page, "Palm Hostel").boundingBox();
  expect([line?.y, line?.height]).toEqual([neighbour?.y, neighbour?.height]);
  // The cards stay still.
  expect(await dragged.boundingBox()).toEqual(before);

  await page.mouse.up();
  await expect(dropLine(page)).toHaveCount(0);
});

test("the line and the empty day's highlight show above the dragged card", async ({ page }) => {
  await openPlanner(page);
  // The markers ignore the pointer, so `elementFromPoint` would skip them.
  await page.addStyleTag({ content: "[data-drop-line] { pointer-events: auto !important; }" });
  const expectMarkerOnTop = async ({ x, y }: { x: number; y: number }) => {
    await expect(dropLine(page)).toHaveCount(1);
    const onTop = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.matches("[data-drop-line]"),
      [x, y],
    );
    expect(onTop).toBe(true);
  };

  const gap = await centreOf(gapBefore(page, "Fort Aguada"));
  await dragCard(page, card(page, "Goa Airport"), gap, { release: false });
  await expectMarkerOnTop(gap);
  await page.mouse.up();

  const emptyDay = await centreOf(dayPanel(page, DAY_4).getByRole("button", { name: "Add a place" }));
  await dragCard(page, card(page, "Goa Airport"), emptyDay, { release: false });
  await expectMarkerOnTop(emptyDay);
  await page.mouse.up();
});

test("no line shows in the gaps beside the dragged card", async ({ page }) => {
  await openPlanner(page);
  await dragCard(page, card(page, "Baga Beach"), await centreOf(gapBefore(page, "Goa Airport")), {
    release: false,
  });
  await expect(dropLine(page)).toHaveCount(1);

  for (const label of ["Baga Beach", "Fort Aguada"]) {
    const { x, y } = await centreOf(gapBefore(page, label));
    await page.mouse.move(x, y, { steps: 5 });
    await expect(dropLine(page)).toHaveCount(0);
  }

  await page.mouse.up();
  await expectNothingMoved(page);
});

test("a click still opens the edit pop-up", async ({ page }) => {
  await openPlanner(page);
  await card(page, "Spice Farm").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a drag does not open the edit pop-up", async ({ page }) => {
  await openPlanner(page);
  const dragged = card(page, "Spice Farm");
  const { x, y } = await centreOf(dragged);
  // Back to where it started, so the mouse is pressed and released over the same button.
  await dragCard(page, dragged, { x: x + 40, y }, { release: false });
  await expect(dragged).toHaveCSS("opacity", "0.4");
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect(dragged).toHaveCSS("opacity", "1");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await dragCard(page, dragged, await centreOf(gapBefore(page, "Palm Hostel")));
  await expectPlaces(page, DAY_2, "d2", ["Old Goa Church"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("moving a card to another day updates the connectors, day commutes and stays of both days", async ({
  page,
}) => {
  await openPlanner(page);
  await expect(dayPanel(page, DAY_1)).toContainText("Staying at Sea View Hotel");
  await expect(dayPanel(page, DAY_2)).toContainText("Where are you staying?");

  await dragCard(page, card(page, "Sea View Hotel"), await centreOf(gapAtEnd(page, DAY_2)));

  async function expectMoved() {
    await expectPlaces(page, DAY_1, "d1", ["Goa Airport", "Baga Beach", "Fort Aguada"]);
    await expectPlaces(page, DAY_2, "d2", ["Old Goa Church", "Spice Farm", "Sea View Hotel"]);
    for (const [day, connectors] of [
      [DAY_1, ["Goa Airport to Baga Beach: ", "Baga Beach to Fort Aguada: "]],
      [
        DAY_2,
        [
          "Fort Aguada to Old Goa Church: day commute, ",
          "Old Goa Church to Spice Farm: ",
          "Spice Farm to Sea View Hotel: ",
        ],
      ],
      [DAY_3, ["Sea View Hotel to Palolem Beach: day commute, ", "Palolem Beach to Palm Hostel: "]],
    ] as const) {
      await expect(travel(page, day)).toHaveCount(connectors.length);
      for (const [index, connector] of connectors.entries()) {
        await expect(travel(page, day).nth(index)).toHaveAccessibleName(
          new RegExp(`^Travel from ${connector}Drive, .* min, .* k?m$`),
        );
      }
    }
    await expect(dayPanel(page, DAY_1)).toContainText("Where are you staying?");
    await expect(dayPanel(page, DAY_2)).toContainText("Staying at Sea View Hotel");
  }

  await expectMoved();
  await page.reload();
  await expectMoved();
});

const FERRY_TRIP: TripDoc = {
  ...PLANNED_TRIP,
  commutes: {
    "fake-baga-beach:fake-fort-aguada": { mode: "DRIVE", customLabel: "Ferry", customMinutes: 30 },
    "fake-old-goa-church:fake-spice-farm": { mode: "WALK" },
  },
};

/** Breaks the pair with the ferry. */
async function moveFort(page: Page) {
  await dragCard(page, card(page, "Fort Aguada"), await centreOf(gapAtEnd(page, DAY_3)));
  await expect(placeCards(dayPanel(page, DAY_3))).toHaveText([
    "Palolem Beach",
    "Palm Hostel",
    "Fort Aguada",
  ]);
  expect((await savedTrip(page)).commutes).toEqual({
    "fake-old-goa-church:fake-spice-farm": { mode: "WALK" },
  });
}

async function expectFerryIsBack(page: Page) {
  await expect(placeCards(dayPanel(page, DAY_1))).toHaveText([
    "Goa Airport",
    "Baga Beach",
    "Fort Aguada",
    "Sea View Hotel",
  ]);
  await expect(travel(page, DAY_1, "Fort Aguada")).toHaveAccessibleName(
    "Travel from Baga Beach to Fort Aguada: Ferry, 30 min",
  );
  await expectNothingMoved(page, FERRY_TRIP);
}

test("undo restores the card's position and the custom commute the move removed", async ({ page }) => {
  await openPlanner(page, FERRY_TRIP);
  await moveFort(page);
  await undoButton(page).click();
  await expectFerryIsBack(page);
});

const NO_MOVE: { where: string; point: (page: Page) => Promise<{ x: number; y: number }> }[] = [
  { where: "in the gap before it", point: (page) => centreOf(gapBefore(page, "Baga Beach")) },
  { where: "in the gap after it", point: (page) => centreOf(gapBefore(page, "Fort Aguada")) },
  {
    where: "on the date column",
    point: (page) => centreOf(dayPanel(page, DAY_2).getByRole("heading")),
  },
  { where: "outside the board", point: (page) => centreOf(page.getByRole("banner")) },
];

for (const { where, point } of NO_MOVE) {
  test(`dropping a card ${where} changes nothing`, async ({ page }) => {
    await openPlanner(page);
    const dragged = card(page, "Baga Beach");
    // First over a gap where it could land.
    await dragCard(page, dragged, await centreOf(gapBefore(page, "Spice Farm")), { release: false });
    await expect(dropLine(page)).toHaveCount(1);

    const { x, y } = await point(page);
    await page.mouse.move(x, y, { steps: 5 });
    await expect(dropLine(page)).toHaveCount(0);
    await page.mouse.up();
    await expect(dragged).toHaveCSS("opacity", "1");
    await expectNothingMoved(page);
  });
}

/** Stops the page's time once it is loaded, so only the test moves it on. */
async function pauseClock(page: Page) {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
}

test("after a move, only the new connectors show as calculating", async ({ page }) => {
  const slowStop: Stop = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" };
  await page.clock.install();
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) =>
      day.id === "d2" ? { ...day, stops: day.stops.toSpliced(1, 0, slowStop) } : day,
    ),
  });
  const calculating = page.getByRole("button", { name: /^Travel from .*calculating$/ });
  const expectCalculating = async (legs: string[]) => {
    await expect(calculating).toHaveCount(legs.length);
    for (const [index, leg] of legs.entries()) {
      await expect(calculating.nth(index)).toHaveAccessibleName(`Travel from ${leg}: calculating`);
    }
  };
  await expect(page.getByRole("button", { name: /^Travel from / })).toHaveCount(10);
  await expect(calculating).toHaveCount(0, { timeout: FAKE_SLOW_DELAY_MS + 5000 });
  await pauseClock(page);

  await dragCard(page, card(page, "Fort Aguada"), await centreOf(gapBefore(page, "Slow Lighthouse")));
  await expectCalculating([
    "Baga Beach to Sea View Hotel",
    "Old Goa Church to Fort Aguada",
    "Fort Aguada to Slow Lighthouse",
  ]);
  await page.clock.runFor(FAKE_DELAY_MS);
  await expectCalculating(["Fort Aguada to Slow Lighthouse"]);
  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  await expectCalculating([]);
});

const message = (page: Page) =>
  page.getByRole("status").filter({ hasText: "Custom travel removed" });
/** The message with its buttons. */
const messageBox = (page: Page) => message(page).locator("..");

test("a move that removes a custom commute shows a message, and its undo restores both", async ({
  page,
}) => {
  await openPlanner(page, FERRY_TRIP);
  await expect(message(page)).toHaveCount(0);
  await moveFort(page);
  await expect(message(page)).toBeVisible();
  await messageBox(page).getByRole("button", { name: "Undo", exact: true }).click();
  await expect(message(page)).toHaveCount(0);
  await expectFerryIsBack(page);
});

test("no message shows for a move that removes no custom commute", async ({ page }) => {
  await openPlanner(page, FERRY_TRIP);
  await dragCard(page, card(page, "Goa Airport"), await centreOf(gapAtEnd(page, DAY_3)));
  await expectPlaces(page, DAY_3, "d3", ["Palolem Beach", "Palm Hostel", "Goa Airport"]);
  expect((await savedTrip(page)).commutes).toEqual(FERRY_TRIP.commutes);
  await expect(message(page)).toHaveCount(0);
});

test("no message shows when deleting a card removes a custom commute", async ({ page }) => {
  await openPlanner(page, FERRY_TRIP);
  await card(page, "Fort Aguada").hover();
  await page.getByRole("button", { name: "Delete Fort Aguada" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expectPlaces(page, DAY_1, "d1", ["Goa Airport", "Baga Beach", "Sea View Hotel"]);
  expect((await savedTrip(page)).commutes).not.toHaveProperty("fake-baga-beach:fake-fort-aguada");
  await expect(message(page)).toHaveCount(0);
});

test("the message closes after 8 seconds", async ({ page }) => {
  await page.clock.install();
  await openPlanner(page, FERRY_TRIP);
  await pauseClock(page);
  await moveFort(page);
  await page.clock.runFor(MESSAGE_MS - 1);
  await expect(message(page)).toBeVisible();
  await page.clock.runFor(1);
  await expect(message(page)).toHaveCount(0);
  // Closing it is not a change to the trip.
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "false");
});

test("the message stays under the mouse, and closes 8 seconds after the mouse leaves", async ({
  page,
}) => {
  await page.clock.install();
  await openPlanner(page, FERRY_TRIP);
  await pauseClock(page);
  await moveFort(page);
  await page.clock.runFor(MESSAGE_MS / 2);

  await messageBox(page).hover();
  await page.clock.runFor(MESSAGE_MS * 3);
  await expect(message(page)).toBeVisible();

  await page.getByRole("banner").hover();
  await page.clock.runFor(MESSAGE_MS - 1);
  await expect(message(page)).toBeVisible();
  await page.clock.runFor(1);
  await expect(message(page)).toHaveCount(0);
});

test("a second move that removes a custom commute restarts the 8 seconds", async ({ page }) => {
  await page.clock.install();
  await openPlanner(page, FERRY_TRIP);
  await pauseClock(page);
  await moveFort(page);
  await page.clock.runFor(MESSAGE_MS - 1000);

  await dragCard(page, card(page, "Spice Farm"), await centreOf(gapAtEnd(page, DAY_1)));
  await expect(placeCards(dayPanel(page, DAY_2))).toHaveText(["Old Goa Church"]);
  expect((await savedTrip(page)).commutes).toEqual({});
  await page.clock.runFor(MESSAGE_MS - 1);
  await expect(message(page)).toBeVisible();
  await page.clock.runFor(1);
  await expect(message(page)).toHaveCount(0);
});

test("the message closes with its button, and the move stays", async ({ page }) => {
  await openPlanner(page, FERRY_TRIP);
  await moveFort(page);
  const afterMove = await savedTrip(page);
  await page.getByRole("button", { name: "Close message" }).click();
  await expect(message(page)).toHaveCount(0);
  expect(await savedTrip(page)).toEqual(afterMove);
});

test("the message closes after the next change", async ({ page }) => {
  // Paused, so the message cannot close on its own.
  await page.clock.install();
  await openPlanner(page, FERRY_TRIP);
  await pauseClock(page);
  await moveFort(page);
  // dnd-kit clears text selections for 50 ms after a drop, which would disturb typing.
  await page.clock.runFor(100);
  await expect(message(page)).toBeVisible();
  const name = page.getByRole("textbox", { name: "Trip name" });
  await name.fill("Beach week");
  await name.press("Enter");
  await expect(message(page)).toHaveCount(0);
  expect((await savedTrip(page)).title).toBe("Beach week");
});

test("the message is gone after visiting the dashboard", async ({ page }) => {
  await openPlanner(page, FERRY_TRIP);
  await moveFort(page);
  await expect(message(page)).toBeVisible();
  const views = page.getByRole("navigation", { name: "View" });
  await views.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await views.getByRole("link", { name: "Planner" }).click();
  await expect(page).toHaveURL("/planner");
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "false");
  await expect(message(page)).toHaveCount(0);
});

/** By id, because the long trip has the same places on many days. */
const cardById = (page: Page, stopId: string) =>
  placeCards(page).filter({ has: page.locator(`[id="stop-${stopId}"]`) });

/** The long trip after one card moved. Both indexes count before the move. */
function moved(
  trip: TripDoc,
  from: { day: number; index: number },
  to: { day: number; index: number },
): TripDoc {
  const days = trip.days.map((day) => ({ ...day, stops: [...day.stops] }));
  const [stop] = days[from.day].stops.splice(from.index, 1);
  const shift = from.day === to.day && to.index > from.index ? 1 : 0;
  days[to.day].stops.splice(to.index - shift, 0, stop);
  return { ...trip, days };
}

async function dropOnGap(page: Page, gap: Locator) {
  const { x, y } = await centreOf(gap);
  await page.mouse.move(x, y, { steps: 5 });
  await expect(dropLine(page)).toHaveCount(1);
  expect((await centreOf(dropLine(page))).x).toBeCloseTo(x, 0);
  await page.mouse.up();
  await expect(dropLine(page)).toHaveCount(0);
}

test("holding a card near the right edge scrolls a long row to a gap that was out of view", async ({
  page,
}) => {
  const trip = longTrip();
  await openPlanner(page, trip);
  const gap = gapAtEnd(page, DAY_1);
  await expect(gap).not.toBeInViewport();

  const row = await dayPanel(page, DAY_1).getByRole("group").boundingBox();
  if (!row) throw new Error("Not visible");
  const edge = { x: row.x + row.width - 15, y: row.y + row.height / 2 };
  await dragCard(page, cardById(page, "d1-s2"), edge, { release: false });
  // To the end, where the row cannot scroll further while the test aims.
  await expect
    .poll(
      () =>
        dayPanel(page, DAY_1)
          .getByRole("group")
          .evaluate((element) => element.scrollWidth - element.clientWidth - element.scrollLeft),
      { timeout: 15_000 },
    )
    .toBeLessThan(1);
  await expect(gap).toBeInViewport({ ratio: 1 });

  await dropOnGap(page, gap);
  expect(await savedTrip(page)).toEqual(moved(trip, { day: 0, index: 1 }, { day: 0, index: 10 }));
});

test("holding a card near the bottom edge scrolls the page to a later day", async ({ page }) => {
  const long = longTrip();
  const trip = { ...long, days: long.days.slice(0, 12) };
  await openPlanner(page, trip);
  const lastDay = page.getByRole("region").last();
  await expect(lastDay).not.toBeInViewport();

  await dragCard(page, cardById(page, "d1-s2"), { x: 800, y: 1285 }, { release: false });
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
        ),
      { timeout: 15_000 },
    )
    .toBeLessThan(1);

  // The first gap, because near the left edge a row that is not scrolled stays still.
  await dropOnGap(page, lastDay.getByRole("button", { name: /^Add a place before / }).first());
  expect(await savedTrip(page)).toEqual(moved(trip, { day: 0, index: 1 }, { day: 11, index: 0 }));
});

test("one move on a 30-day trip is saved", async ({ page }) => {
  const trip = longTrip();
  await openPlanner(page, trip);
  const gap = dayPanel(page, DAY_2)
    .getByRole("button", { name: /^Add a place before / })
    .nth(2);
  await dragCard(page, cardById(page, "d1-s2"), await centreOf(gap));
  await expect(placeCards(dayPanel(page, DAY_2))).toHaveCount(11);
  expect(await savedTrip(page)).toEqual(moved(trip, { day: 0, index: 1 }, { day: 1, index: 2 }));
});

test("Escape cancels a drag and opens no pop-up", async ({ page }) => {
  await openPlanner(page);
  const dragged = card(page, "Spice Farm");
  const start = await centreOf(dragged);
  await dragCard(page, dragged, await centreOf(gapBefore(page, "Palm Hostel")), { release: false });
  await expect(dropLine(page)).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(dragged).toHaveCSS("opacity", "1");
  await expectNothingMoved(page);
  // Released over the card it was pressed on, which the browser counts as a click. Much later than the key.
  await page.mouse.move(start.x, start.y, { steps: 4 });
  await page.waitForTimeout(200);
  await page.mouse.up();
  await page.waitForTimeout(100);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectNothingMoved(page);

  await dragged.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

const NOT_DRAGGABLE: { what: string; control: (page: Page) => Locator }[] = [
  {
    what: "the delete icon",
    control: (page) => page.getByRole("button", { name: "Delete Spice Farm" }),
  },
  { what: "a connector", control: (page) => travel(page, DAY_2, "Spice Farm") },
  { what: "a +", control: (page) => gapBefore(page, "Spice Farm") },
];

for (const { what, control } of NOT_DRAGGABLE) {
  test(`pressing and moving on ${what} starts no drag`, async ({ page }) => {
    await openPlanner(page);
    // The delete icon shows only while the mouse is over its card.
    await card(page, "Spice Farm").hover();
    await control(page).hover();
    await page.mouse.down();
    const { x, y } = await centreOf(gapBefore(page, "Palm Hostel"));
    await page.mouse.move(x, y, { steps: 12 });
    await expect(dropLine(page)).toHaveCount(0);
    await expect(card(page, "Spice Farm")).toHaveCSS("opacity", "1");
    await page.mouse.up();
    await expectNothingMoved(page);
  });
}

test("moving the mouse less than 6 px is still a click", async ({ page }) => {
  await openPlanner(page);
  const { x, y } = await centreOf(card(page, "Spice Farm"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 5, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("dialog", { name: "Edit place" })).toBeVisible();
});

test("moving a day's last card changes that night's stay, and the card keeps its note", async ({
  page,
}) => {
  const table: Stop = { id: "table", label: "Corner table", note: "Ask for Maria" };
  await openPlanner(page, {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) =>
      // Without the first place, so the last card is in view.
      day.id === "d1" ? { ...day, stops: [...day.stops.slice(1), table] } : day,
    ),
  });
  await expect(dayPanel(page, DAY_1)).toContainText("Where are you staying?");

  await dragCard(page, card(page, "Corner table"), await centreOf(gapBefore(page, "Old Goa Church")));
  await expect(dayPanel(page, DAY_1)).toContainText("Staying at Sea View Hotel");
  await expect(placeCards(dayPanel(page, DAY_2)).first()).toContainText("Ask for Maria");
  expect((await savedTrip(page)).days[1].stops[0]).toEqual(table);
});

test("swiping a row on a card scrolls it and moves no card", async ({ browser }) => {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    // Wide enough for the day boards.
    viewport: { width: 900, height: 720 },
  });
  const page = await context.newPage();
  const touchErrors = collectErrors(page);
  await openPlanner(page);
  const row = dayPanel(page, DAY_1).getByRole("group");
  expect(await row.evaluate((element) => element.scrollLeft)).toBe(0);

  const { x, y } = await centreOf(card(page, "Goa Airport"));
  const session = await context.newCDPSession(page);
  await session.send("Input.synthesizeScrollGesture", {
    x,
    y,
    xDistance: -150,
    gestureSourceType: "touch",
  });
  await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(100);
  await expectNothingMoved(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(touchErrors).toEqual([]);
  await context.close();
});
