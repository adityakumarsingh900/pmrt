import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  centreOf,
  collectErrors,
  dragCard,
  placeCards,
  PLANNED_TRIP,
  savedTrip,
  store,
} from "./helpers";

let errors: string[];

// Every day and gap used here is in view, and away from the edges where a drag scrolls.
test.use({ viewport: { width: 1440, height: 1300 } });

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await store(page, JSON.stringify(PLANNED_TRIP));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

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

async function savedDay(page: Page, dayId: string) {
  const trip = await savedTrip(page);
  return trip.days.find((day) => day.id === dayId)?.stops.map(({ label }) => label);
}

/** On the page and in the saved trip. */
async function expectPlaces(page: Page, day: string, dayId: string, labels: string[]) {
  await expect(placeCards(dayPanel(page, day))).toHaveText(labels);
  expect(await savedDay(page, dayId)).toEqual(labels);
}

test("a card moves to the right and to the left within its day", async ({ page }) => {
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
    await dragCard(page, card(page, "Spice Farm"), await centreOf(gap(page)));
    await expectPlaces(page, DAY_3, "d3", places);
    await expectPlaces(page, DAY_2, "d2", ["Old Goa Church"]);
  });
}

test("a card moves to an empty day, which shows where it lands", async ({ page }) => {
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

test("no line shows beside the dragged card, and a drop there changes nothing", async ({ page }) => {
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
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
});

test("a click still opens the edit pop-up", async ({ page }) => {
  await card(page, "Spice Farm").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a drag does not open the edit pop-up", async ({ page }) => {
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
