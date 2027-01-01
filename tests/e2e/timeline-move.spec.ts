import { expect, test, type Locator, type Page } from "@playwright/test";
import type { TripDoc } from "../../src/core/trip";
import {
  centreOf,
  collectErrors,
  horizontalOverflow,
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

const DAYS = [
  "Saturday 16 January",
  "Sunday 17 January",
  "Monday 18 January",
  "Tuesday 19 January", // no places
  "Wednesday 20 January",
];
const [DAY_1, DAY_2, DAY_3, DAY_4, DAY_5] = DAYS;

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });
const moveUp = (page: Page, label: string) => button(page, `Move up ${label}`);
const moveDown = (page: Page, label: string) => button(page, `Move down ${label}`);
const undoButton = (page: Page) => button(page.getByRole("banner"), "Undo");
const travel = (page: Page, day: string, to: string) =>
  dayPanel(page, day).getByRole("button", { name: new RegExp(`^Travel from .* to ${to}`) });

/** On the page and in the saved trip. */
async function expectPlaces(page: Page, day: string, labels: string[]) {
  const cards = dayPanel(page, day).getByRole("button", { name: /^Edit / });
  await expect(cards).toHaveCount(labels.length);
  for (const [index, label] of labels.entries()) {
    await expect(cards.nth(index)).toHaveAccessibleName(`Edit ${label}`);
  }
  const saved = (await savedTrip(page)).days[DAYS.indexOf(day)];
  expect(saved.stops.map(({ label }) => label)).toEqual(labels);
}

test("a card moves up and down within its day", async ({ page }) => {
  await openPlanner(page);
  await moveUp(page, "Fort Aguada").tap();
  await expectPlaces(page, DAY_1, ["Goa Airport", "Fort Aguada", "Baga Beach", "Sea View Hotel"]);
  await expect(moveUp(page, "Fort Aguada")).toBeFocused();

  await moveDown(page, "Goa Airport").tap();
  await expectPlaces(page, DAY_1, ["Fort Aguada", "Goa Airport", "Baga Beach", "Sea View Hotel"]);
  await expect(moveDown(page, "Goa Airport")).toBeFocused();
});

test("Move up on a day's first card puts it at the end of the previous day", async ({ page }) => {
  await openPlanner(page);
  await moveUp(page, "Palolem Beach").tap();
  await expectPlaces(page, DAY_2, ["Old Goa Church", "Spice Farm", "Palolem Beach"]);
  await expectPlaces(page, DAY_3, ["Palm Hostel"]);
  await expect(moveUp(page, "Palolem Beach")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "moved to" })).toHaveText(
    `Palolem Beach moved to ${DAY_2}, place 3 of 3`,
  );

  // The text is about the last change only.
  await undoButton(page).tap();
  await expectPlaces(page, DAY_3, ["Palolem Beach", "Palm Hostel"]);
  await expect(page.getByRole("status").filter({ hasText: "moved to" })).toHaveCount(0);
});

test("Move down on a day's last card puts it at the start of the next day", async ({ page }) => {
  await openPlanner(page);
  await moveDown(page, "Sea View Hotel").tap();
  await expectPlaces(page, DAY_1, ["Goa Airport", "Baga Beach", "Fort Aguada"]);
  await expectPlaces(page, DAY_2, ["Sea View Hotel", "Old Goa Church", "Spice Farm"]);
  await expect(moveDown(page, "Sea View Hotel")).toBeFocused();
});

test("a card moves into an empty day, and out of a day that becomes empty", async ({ page }) => {
  await openPlanner(page);
  await moveDown(page, "Palm Hostel").tap();
  await expectPlaces(page, DAY_3, ["Palolem Beach"]);
  await expectPlaces(page, DAY_4, ["Palm Hostel"]);

  await moveDown(page, "Palm Hostel").tap();
  await expectPlaces(page, DAY_4, []);
  await expectPlaces(page, DAY_5, ["Palm Hostel", "Stone Temple", "Garden table"]);
});

test("the first card of day 2 can move up to an empty day 1", async ({ page }) => {
  const days = PLANNED_TRIP.days.with(0, { id: "d1", stops: [] });
  await openPlanner(page, { ...PLANNED_TRIP, days });
  await expect(moveUp(page, "Old Goa Church")).toHaveAttribute("aria-disabled", "false");
  await moveUp(page, "Old Goa Church").tap();
  await expectPlaces(page, DAY_1, ["Old Goa Church"]);
  await expect(moveUp(page, "Old Goa Church")).toHaveAttribute("aria-disabled", "true");
});

test("the trip's first card cannot move up, and its last card cannot move down", async ({
  page,
}) => {
  await openPlanner(page);
  await expect(page.locator("button[id^=move-][aria-disabled=true]")).toHaveCount(2);
  for (const end of [moveUp(page, "Goa Airport"), moveDown(page, "Garden table")]) {
    await expect(end).toHaveAttribute("aria-disabled", "true");
    // Playwright waits for an enabled button, and this one never is.
    await end.tap({ force: true });
  }
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("status").filter({ hasText: "moved to" })).toHaveCount(0);
});

test("the button keeps focus when the card reaches the end of the trip", async ({ page }) => {
  await openPlanner(page);
  await moveUp(page, "Baga Beach").tap();
  await expectPlaces(page, DAY_1, ["Baga Beach", "Goa Airport", "Fort Aguada", "Sea View Hotel"]);
  await expect(moveUp(page, "Baga Beach")).toHaveAttribute("aria-disabled", "true");
  await expect(moveUp(page, "Baga Beach")).toBeFocused();

  await moveDown(page, "Stone Temple").tap();
  await expectPlaces(page, DAY_5, ["Garden table", "Stone Temple"]);
  await expect(moveDown(page, "Stone Temple")).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page, "Stone Temple")).toBeFocused();
});

for (const { what, name, day, first, second } of [
  {
    what: "down within a day, then to the next day",
    name: "Move down Fort Aguada",
    day: [DAY_1, DAY_2],
    first: ["Goa Airport", "Baga Beach", "Sea View Hotel", "Fort Aguada"],
    second: ["Fort Aguada", "Old Goa Church", "Spice Farm"],
  },
  {
    // The stay above the card turns into a question, which is taller.
    what: "up within a day whose stay changes, then to the previous day",
    name: "Move up Palm Hostel",
    day: [DAY_3, DAY_2],
    first: ["Palm Hostel", "Palolem Beach"],
    second: ["Old Goa Church", "Spice Farm", "Palm Hostel"],
  },
  {
    what: "up through an empty day",
    name: "Move up Stone Temple",
    day: [DAY_4, DAY_3],
    first: ["Stone Temple"],
    second: ["Palolem Beach", "Palm Hostel", "Stone Temple"],
  },
]) {
  test(`two taps at the same point move the same card twice: ${what}`, async ({ page }) => {
    await openPlanner(page);
    const pressed = button(page, name);
    await pressed.evaluate((element) => element.scrollIntoView({ block: "center" }));
    const point = await centreOf(pressed);
    const expectSameHeight = async () => {
      // The browser may correct the scroll position itself in the next frames.
      await page.waitForTimeout(100);
      expect(Math.abs((await centreOf(pressed)).y - point.y)).toBeLessThanOrEqual(2);
    };

    await page.touchscreen.tap(point.x, point.y);
    await expectPlaces(page, day[0], first);
    await expectSameHeight();

    await page.touchscreen.tap(point.x, point.y);
    await expectPlaces(page, day[1], second);
    await expectSameHeight();
    await expect(pressed).toBeFocused();
  });
}

test("a move updates the travel, the day commute and the stays", async ({ page }) => {
  await openPlanner(page);
  await expect(dayPanel(page, DAY_1)).toContainText("Staying at Sea View Hotel");
  await moveDown(page, "Sea View Hotel").tap();

  await expect(dayPanel(page, DAY_1)).toContainText("Where are you staying?");
  await expect(travel(page, DAY_1, "")).toHaveCount(2);
  await expect(travel(page, DAY_2, "Sea View Hotel")).toHaveAccessibleName(
    /^Travel from Fort Aguada to Sea View Hotel: day commute, Drive, \d+ min/,
  );
  await expect(travel(page, DAY_2, "Sea View Hotel")).toContainText("Day commute");
  await expect(travel(page, DAY_2, "Old Goa Church")).toHaveAccessibleName(
    /^Travel from Sea View Hotel to Old Goa Church/,
  );
  await expect(travel(page, DAY_2, "Old Goa Church")).not.toContainText("Day commute");
});

test("a move that removes a custom commute says so, and its undo restores both", async ({
  page,
}) => {
  const trip: TripDoc = {
    ...PLANNED_TRIP,
    commutes: {
      "fake-baga-beach:fake-fort-aguada": {
        mode: "DRIVE",
        customLabel: "Ferry",
        customMinutes: 30,
      },
    },
  };
  await openPlanner(page, trip);
  await moveUp(page, "Fort Aguada").tap();
  const message = page.getByRole("status").filter({ hasText: "Custom travel removed" });
  await expect(message).toBeVisible();
  expect((await savedTrip(page)).commutes).toEqual({});

  await button(message.locator(".."), "Undo").tap();
  await expect(message).toHaveCount(0);
  await expectPlaces(page, DAY_1, ["Goa Airport", "Baga Beach", "Fort Aguada", "Sea View Hotel"]);
  await expect(travel(page, DAY_1, "Fort Aguada")).toContainText("Ferry");
  expect(await savedTrip(page)).toEqual(trip);
});

for (const { where, block } of [
  { where: "bottom", block: "end" },
  { where: "top", block: "start" },
] as const) {
  test(`at the ${where} of the screen, the message about removed travel does not get the second tap`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openPlanner(page, {
      ...PLANNED_TRIP,
      commutes: { "fake-fort-aguada:fake-sea-view-hotel": { mode: "WALK" } },
    });
    const pressed = moveUp(page, "Sea View Hotel");
    await pressed.evaluate((element, at) => {
      element.scrollIntoView({ block: at });
      // Away from the edge, where the message is.
      window.scrollBy(0, at === "end" ? 20 : -20);
    }, block);
    const point = await centreOf(pressed);
    await page.touchscreen.tap(point.x, point.y);
    const message = page.getByRole("status").filter({ hasText: "Custom travel removed" });
    await expect(message).toBeInViewport({ ratio: 1 });

    await page.touchscreen.tap(point.x, point.y);
    await expectPlaces(page, DAY_1, ["Goa Airport", "Sea View Hotel", "Baga Beach", "Fort Aguada"]);
    await expect(pressed).toBeFocused();
  });
}

for (const width of [360, 390]) {
  test(`the card's three buttons fit a ${width} px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await openPlanner(page);
    const edge = await button(page, "Edit Fort Aguada").boundingBox();
    let previousEnd = edge?.x ?? 0;
    for (const action of ["Move up", "Move down", "Delete"]) {
      const box = await button(page, `${action} Fort Aguada`).boundingBox();
      if (!box || !edge) throw new Error("Not visible");
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(previousEnd);
      previousEnd = box.x + box.width;
      expect(previousEnd).toBeLessThanOrEqual(edge.x + edge.width);
    }
    expect(await horizontalOverflow(page)).toBe(0);
  });
}
