import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import type { Stop, TripDoc } from "../../src/core/trip";
import { FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { FAILING_PLACE_ID, NO_ROUTE_PLACE_ID } from "../../src/providers/fake-places";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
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
const DAY_5 = "Wednesday 20 January";

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

/** The travel buttons of a day, or those that lead to one place. */
const travel = (page: Page, day: string, to = "") =>
  dayPanel(page, day).getByRole("button", { name: new RegExp(`^Travel from .* to ${to}`) });

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return box;
}

test("a connector shows the time above its line and the distance below it", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(
    "Travel from Baga Beach to Fort Aguada: Drive, 11 min, 7.4 km",
  );
  await expect(connector).toHaveText("11 min");
  await expect(connector.locator("svg")).toBeVisible();

  const time = await boxOf(connector.getByText("11 min"));
  const gap = dayPanel(page, DAY_1)
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: "Edit Fort Aguada" }) });
  const distance = await boxOf(gap.getByText("7.4 km", { exact: true }));
  const line = await boxOf(gap.locator(".bg-line").first());
  const card = await boxOf(gap.locator(".w-stop-card"));
  expect(time.y + time.height).toBeLessThan(line.y);
  expect(distance.y).toBeGreaterThan(line.y + line.height);
  expect(line.y + line.height / 2).toBeCloseTo(card.y + card.height / 2, 0);
});

test("the trip's first place has no connector", async ({ page }) => {
  await openPlanner(page);
  // Four places.
  await expect(travel(page, DAY_1)).toHaveCount(3);
  await expect(travel(page, DAY_1, "Goa Airport")).toHaveCount(0);
});

test("the trip's first place has no connector when day 1 is empty", async ({ page }) => {
  const [first, ...others] = PLANNED_TRIP.days;
  await openPlanner(page, { ...PLANNED_TRIP, days: [{ ...first, stops: [] }, ...others] });
  await expect(travel(page, DAY_2)).toHaveCount(1);
  await expect(travel(page, DAY_2, "Old Goa Church")).toHaveCount(0);
  await expect(dayPanel(page, DAY_2).getByText("Day commute")).toHaveCount(0);
});

for (const { when, day, from, to } of [
  { when: "", day: DAY_2, from: "Sea View Hotel", to: "Old Goa Church" },
  { when: " after an empty day", day: DAY_5, from: "Palm Hostel", to: "Stone Temple" },
]) {
  test(`only a day's first card shows its day commute${when}`, async ({ page }) => {
    await openPlanner(page);
    const first = travel(page, day, to);
    await expect(first).toHaveAccessibleName(
      new RegExp(`^Travel from ${from} to ${to}: day commute, Drive, .* min, .* km$`),
    );
    await expect(first).toContainText("Day commute");
    await expect(dayPanel(page, day).getByText("Day commute")).toHaveCount(1);
  });
}

test("a long custom label is cut off and stays between the cards", async ({ page }) => {
  const label = "Overnight ferry to the old harbour";
  await openPlanner(page, {
    ...PLANNED_TRIP,
    commutes: {
      "fake-sea-view-hotel:fake-old-goa-church": {
        mode: "DRIVE",
        customLabel: label,
        customMinutes: 765,
      },
    },
  });
  const connector = travel(page, DAY_2, "Old Goa Church");
  await expect(connector).toHaveAccessibleName(
    `Travel from Sea View Hotel to Old Goa Church: day commute, ${label}, 12 hr 45 min`,
  );
  await expect(connector.getByText(label)).toHaveCSS("text-overflow", "ellipsis");
  await expect(connector.locator("svg")).toHaveCount(0);
  const row = await boxOf(dayPanel(page, DAY_2).getByRole("group"));
  const box = await boxOf(connector);
  const card = await boxOf(dayPanel(page, DAY_2).locator(".w-stop-card").first());
  expect(box.x).toBeGreaterThanOrEqual(row.x);
  expect(box.x + box.width).toBeLessThanOrEqual(card.x);
});

const details = (page: Page) => page.getByRole("group", { name: /^Travel from / });

async function openDetails(page: Page, connector: Locator) {
  await connector.click();
  const popover = details(page);
  await expect(popover).toBeVisible();
  const button = (name: string) => popover.getByRole("button", { name, exact: true });
  return { popover, change: button("Change travel"), add: button("Add a place here") };
}

async function openTravel(page: Page, connector: Locator) {
  // "Add travel time" has no details to show first.
  if ((await connector.innerText()).includes("Add travel time")) await connector.click();
  else await (await openDetails(page, connector)).change.click();
  await expect(details(page)).toHaveCount(0);
  const dialog = page.getByRole("dialog", { name: "Change travel" });
  await expect(dialog).toBeVisible();
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  return { dialog, save: button("Save"), reset: button("Reset to Drive"), clear: button("Clear"), button };
}

const DRIVE_TO_FORT = "Travel from Baga Beach to Fort Aguada: Drive, 11 min, 7.4 km";
const WALK_TO_FORT = /^Travel from Baga Beach to Fort Aguada: Walk, .* min, .* km$/;

test("changing the mode changes the time, and resetting brings the first time back", async ({
  page,
}) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);

  let popUp = await openTravel(page, connector);
  await expect(popUp.dialog.getByText("From Baga Beach to Fort Aguada")).toBeVisible();
  await expect(popUp.dialog.getByRole("radio", { name: "Drive" })).toBeChecked();
  await expect(popUp.reset).toHaveCount(0);
  await expect(popUp.clear).toHaveCount(0);
  await popUp.dialog.getByRole("radio", { name: "Walk" }).check();
  await popUp.save.click();
  await expect(popUp.dialog).toHaveCount(0);
  await expect(connector).toBeFocused();
  await expect(connector).toHaveAccessibleName(WALK_TO_FORT);
  await expect(connector).not.toHaveText("11 min");
  const walkTime = await connector.innerText();
  expect((await savedTrip(page)).commutes).toEqual({
    "fake-baga-beach:fake-fort-aguada": { mode: "WALK" },
  });

  await page.reload();
  await expect(connector).toHaveAccessibleName(WALK_TO_FORT);
  await expect(connector).toHaveText(walkTime);

  popUp = await openTravel(page, connector);
  await expect(popUp.dialog.getByRole("radio", { name: "Walk" })).toBeChecked();
  await popUp.reset.click();
  await expect(popUp.dialog).toHaveCount(0);
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("closing the travel pop-up without saving changes nothing", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  for (const close of ["Cancel", "Close", "Escape"]) {
    const { dialog, button } = await openTravel(page, connector);
    // The choice from the last time is gone too.
    await expect(dialog.getByRole("radio", { name: "Drive" })).toBeChecked();
    await dialog.getByRole("radio", { name: "Walk" }).check();
    if (close === "Escape") await page.keyboard.press("Escape");
    else await button(close).click();
    await expect(dialog).toHaveCount(0);
    await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  }
});

test("travel to a custom card takes a typed duration, which can be cleared", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_5, "Garden table");
  await expect(connector).toHaveText("Add travel time");

  let popUp = await openTravel(page, connector);
  await expect(popUp.dialog.getByRole("radio")).toHaveCount(0);
  await expect(popUp.clear).toHaveCount(0);
  await popUp.dialog.getByRole("textbox", { name: "Minutes" }).fill("25");
  await popUp.save.click();
  await expect(connector).toHaveText("25 min");
  expect((await savedTrip(page)).commutes).toEqual({
    "fake-stone-temple:garden-table": { mode: "DRIVE", customMinutes: 25 },
  });

  popUp = await openTravel(page, connector);
  await expect(popUp.dialog.getByRole("textbox", { name: "Minutes" })).toHaveValue("25");
  await expect(popUp.reset).toHaveCount(0);
  await popUp.clear.click();
  await expect(connector).toHaveText("Add travel time");
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

/** Shown on hover. It has no role, because it is hidden from screen readers. */
const preview = (page: Page) => page.locator("[popover=manual]");

async function expectBeside(page: Page, popover: Locator, connector: Locator) {
  await expect(popover).toBeInViewport({ ratio: 1 });
  const box = await boxOf(popover);
  // The whole gap, which is as tall as a card.
  const gap = await boxOf(connector.locator(".."));
  const below = box.y - (gap.y + gap.height);
  const above = gap.y - (box.y + box.height);
  expect(Math.max(below, above)).toBeGreaterThanOrEqual(0);
  expect(Math.max(below, above)).toBeLessThan(12);
  expect(box.x).toBeLessThan(gap.x + gap.width);
  expect(box.x + box.width).toBeGreaterThan(gap.x);
  // Nothing covers its corners.
  for (const [x, y] of [
    [box.x + 20, box.y + 4],
    [box.x + box.width - 20, box.y + box.height - 4],
  ]) {
    expect(await popover.evaluate((element, at) => element.contains(document.elementFromPoint(at[0], at[1])), [x, y])).toBe(true);
  }
}

test("hovering a connector previews its route until the mouse moves away", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
  await connector.hover();
  await expect(preview(page)).toBeVisible();
  await expect(preview(page)).toContainText("Baga Beach");
  await expect(preview(page)).toContainText("Fort Aguada");
  await expect(preview(page)).toContainText("Drive • 11 min • 7.4 km");
  await expect(preview(page).locator("button")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(preview(page)).toHaveCount(0);

  // A click replaces it with the popover.
  await connector.hover();
  await expect(preview(page)).toBeVisible();
  await openDetails(page, connector);
  await expect(preview(page)).toHaveCount(0);
});

test("scrolling the row hides the preview", async ({ page }) => {
  await openPlanner(page);
  await travel(page, DAY_1, "Fort Aguada").hover();
  await expect(preview(page)).toBeVisible();
  await page.mouse.wheel(60, 0);
  await expect(preview(page)).toHaveCount(0);
});

for (const { where, day, to } of [
  { where: "in the first row", day: DAY_1, to: "Fort Aguada" },
  { where: "at the end of a scrolled row", day: DAY_1, to: "Sea View Hotel" },
  { where: "on the last day", day: DAY_5, to: "Stone Temple" },
]) {
  test(`a click opens the travel details beside a connector ${where}`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 720 });
    await openPlanner(page);
    const connector = travel(page, day, to);
    await expect(connector).toHaveAccessibleName(/ km$/);
    const { popover, change, add } = await openDetails(page, connector);
    await expect(popover).toContainText(to);
    await expect(change).toBeVisible();
    await expect(add).toBeVisible();
    await expectBeside(page, popover, connector);
    if (to === "Sea View Hotel") {
      const row = dayPanel(page, day).getByRole("group", { name: /^Places on / });
      expect(await row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    }
  });
}

test("the travel details show a long label in full", async ({ page }) => {
  const customLabel = "Overnight ferry to the old harbour";
  await openPlanner(page, {
    ...PLANNED_TRIP,
    commutes: { "fake-baga-beach:fake-fort-aguada": { mode: "DRIVE", customLabel } },
  });
  const { popover } = await openDetails(page, travel(page, DAY_1, "Fort Aguada"));
  const label = popover.getByText(customLabel, { exact: true });
  await expect(label).toBeVisible();
  expect(await label.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});

test("a second click or a click outside closes the travel details", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  const { popover } = await openDetails(page, connector);
  await connector.click();
  await expect(popover).toHaveCount(0);
  await openDetails(page, connector);
  await page.mouse.click(5, 5);
  await expect(popover).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a place added from the travel details lands between the two cards", async ({ page }) => {
  await openPlanner(page);
  const { add } = await openDetails(page, travel(page, DAY_1, "Fort Aguada"));
  await add.click();
  await expect(details(page)).toHaveCount(0);
  const dialog = page.getByRole("dialog", { name: `Add a place to ${DAY_1}` });
  await dialog.getByRole("combobox", { name: "Search for a place" }).fill("Spice Farm");
  await dialog.getByRole("option", { name: "Spice Farm" }).first().click();
  await dialog.getByRole("button", { name: "Add place", exact: true }).click();
  await expect(placeCards(dayPanel(page, DAY_1))).toHaveText([
    "Goa Airport",
    "Baga Beach",
    "Spice Farm",
    "Fort Aguada",
    "Sea View Hotel",
  ]);
});

test("on a touch screen, one tap opens the travel details with both actions", async ({
  browser,
}) => {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    // Wide enough for the day boards.
    viewport: { width: 900, height: 720 },
  });
  const page = await context.newPage();
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
  // At this width the row's edge cuts off the button, and then also its details.
  await connector.scrollIntoViewIfNeeded();
  // At the bottom of the button, where the time is and the `+` is close.
  const { width, height } = await boxOf(connector);
  await connector.tap({ position: { x: width / 2, y: height - 3 } });
  await expect(details(page)).toBeInViewport({ ratio: 1 });
  await expect(preview(page)).toHaveCount(0);
  await expect(details(page).getByRole("button", { name: "Change travel" })).toBeVisible();
  await expect(details(page).getByRole("button", { name: "Add a place here" })).toBeVisible();
  await context.close();
});

/** Opens the pop-up and finds a place. The caller adds it. */
async function findPlace(page: Page, day: string, before: string, place: string) {
  await dayPanel(page, day)
    .getByRole("button", { name: `Add a place before ${before}`, exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: `Add a place to ${day}`, exact: true });
  await dialog.getByRole("combobox", { name: "Search for a place" }).fill(place);
  await dialog.getByRole("option", { name: place }).first().click();
  return dialog.getByRole("button", { name: "Add place", exact: true });
}

async function rename(page: Page, day: string, label: string, next: string) {
  await dayPanel(page, day).getByRole("button", { name: `Edit ${label}`, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Edit place", exact: true });
  await dialog.getByRole("textbox", { name: "Name" }).fill(next);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

/** The space before a card, with its connector. */
const gapBefore = (page: Page, day: string, label: string) =>
  dayPanel(page, day)
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: `Edit ${label}`, exact: true }) })
    .locator(".w-travel-gap");

const allTravel = (page: Page) => page.getByRole("button", { name: /^Travel from / });
const calculating = (page: Page) =>
  page.getByRole("button", { name: /^Travel from .*calculating$/ });
const names = (buttons: Locator) =>
  buttons.evaluateAll((elements) => elements.map((element) => element.getAttribute("aria-label")));

/** The planned trip with other places on its first day. */
const withFirstDay = (stops: Stop[]): TripDoc => ({
  ...PLANNED_TRIP,
  days: PLANNED_TRIP.days.map((day, index) => (index === 0 ? { ...day, stops } : day)),
});

const BAGA: Stop = { id: "baga", placeId: "fake-baga-beach", label: "Baga Beach" };
const FORT: Stop = { id: "fort", placeId: "fake-fort-aguada", label: "Fort Aguada" };

test("only the connectors of a new slow place load, and cards can be edited meanwhile", async ({
  page,
}) => {
  await page.clock.install();
  await openPlanner(page);
  await expect(allTravel(page)).toHaveCount(9);
  await expect(calculating(page)).toHaveCount(0);
  const before = await names(allTravel(page));
  const split = before.findIndex((name) => name?.includes("from Old Goa Church to Spice Farm"));

  const addPlace = await findPlace(page, DAY_2, "Spice Farm", "Slow Lighthouse");
  await expect(addPlace).not.toHaveAttribute("aria-busy", { timeout: FAKE_SLOW_DELAY_MS + 5000 });
  // The routes stay slow until the test moves the clock on.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await addPlace.click();
  await expect(calculating(page)).toHaveCount(2);
  expect(await names(allTravel(page))).toEqual(
    before.toSpliced(
      split,
      1,
      "Travel from Old Goa Church to Slow Lighthouse: calculating",
      "Travel from Slow Lighthouse to Spice Farm: calculating",
    ),
  );

  await rename(page, DAY_2, "Slow Lighthouse", "Old lighthouse");
  await expect(placeCards(dayPanel(page, DAY_2))).toHaveText([
    "Old Goa Church",
    "Old lighthouse",
    "Spice Farm",
  ]);
  await expect(calculating(page)).toHaveCount(2);

  await page.clock.runFor(FAKE_SLOW_DELAY_MS);
  await expect(calculating(page)).toHaveCount(0);
  await expect(travel(page, DAY_2, "Old lighthouse")).toHaveAccessibleName(/: Drive, .* min, .* km$/);
  await expect(travel(page, DAY_2, "Spice Farm")).toHaveAccessibleName(/: Drive, .* min, .* km$/);
});

for (const { what, placeId, label } of [
  { what: "fail", placeId: FAILING_PLACE_ID, label: "Broken Bridge" },
  { what: "do not exist", placeId: NO_ROUTE_PLACE_ID, label: "Remote Island" },
]) {
  test(`routes that ${what} take a typed duration and do not block editing`, async ({ page }) => {
    await openPlanner(page, withFirstDay([BAGA, { id: "bad", placeId, label }, FORT]));
    const connector = travel(page, DAY_1, label);
    await expect(connector).toHaveText("Add travel time");
    await expect(travel(page, DAY_1, "Fort Aguada")).toHaveText("Add travel time");

    const { dialog, save } = await openTravel(page, connector);
    await expect(dialog.getByRole("radio", { name: "Custom" })).toBeChecked();
    await dialog.getByRole("textbox", { name: "Minutes" }).fill("40");
    await save.click();
    await expect(connector).toHaveText("40 min");

    await rename(page, DAY_1, "Baga Beach", "Beach");
    await (await findPlace(page, DAY_1, "Fort Aguada", "Spice Farm")).click();
    const cards = placeCards(dayPanel(page, DAY_1));
    await expect(cards).toHaveText(["Beach", label, "Spice Farm", "Fort Aguada"]);
    await expect(travel(page, DAY_1, "Spice Farm")).toHaveText("Add travel time");
    await expect(travel(page, DAY_1, "Fort Aguada")).toHaveAccessibleName(/ min, .* km$/);

    await cards.last().hover();
    await dayPanel(page, DAY_1).getByRole("button", { name: "Delete Fort Aguada" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
    await expect(cards).toHaveText(["Beach", label, "Spice Farm"]);

    await page.reload();
    await expect(cards).toHaveText(["Beach", label, "Spice Farm"]);
    await expect(connector).toHaveText("40 min");
  });
}

test("a custom label shows without a time until a duration is added", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  const gap = gapBefore(page, DAY_1, "Fort Aguada");
  await expect(gap).toContainText("7.4 km");

  let popUp = await openTravel(page, connector);
  await popUp.dialog.getByRole("radio", { name: "Custom" }).check();
  await popUp.dialog.getByRole("textbox", { name: "Label" }).fill("Overnight ferry");
  await popUp.save.click();
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await expect(connector).toHaveAccessibleName(
      "Travel from Baga Beach to Fort Aguada: Overnight ferry",
    );
    // The gap's whole text, so there is no time and no distance.
    await expect(gap).toHaveText("Overnight ferry");
    await expect(connector.locator("svg")).toHaveCount(0);
  }

  popUp = await openTravel(page, connector);
  await expect(popUp.dialog.getByRole("textbox", { name: "Label" })).toHaveValue("Overnight ferry");
  await popUp.dialog.getByRole("textbox", { name: "Hours" }).fill("12");
  await popUp.save.click();
  await expect(connector).toHaveAccessibleName(
    "Travel from Baga Beach to Fort Aguada: Overnight ferry, 12 hr",
  );
  await expect(connector.getByText("Overnight ferry", { exact: true })).toBeVisible();
  await expect(connector.getByText("12 hr", { exact: true })).toBeVisible();
});

test("a duration without a label replaces the route and shows only the time", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
  const { dialog, save } = await openTravel(page, connector);
  await dialog.getByRole("radio", { name: "Custom" }).check();
  await dialog.getByRole("textbox", { name: "Minutes" }).fill("50");
  await save.click();
  await expect(connector).toHaveAccessibleName("Travel from Baga Beach to Fort Aguada: 50 min");
  await expect(gapBefore(page, DAY_1, "Fort Aguada")).toHaveText("50 min");
  await expect(connector.locator("svg")).toHaveCount(0);
});

test("a place added before the trip's first place gives that one a connector", async ({ page }) => {
  await openPlanner(page);
  await (await findPlace(page, DAY_1, "Goa Airport", "Hampi")).click();
  await expect(placeCards(dayPanel(page, DAY_1)).first()).toHaveText("Hampi");
  await expect(travel(page, DAY_1, "Goa Airport")).toHaveAccessibleName(
    /^Travel from Hampi to Goa Airport: Drive, .* min, .* km$/,
  );
  await expect(travel(page, DAY_1, "Hampi")).toHaveCount(0);
});

test("two cards of one place show no travel, only the add button", async ({ page }) => {
  await openPlanner(page, withFirstDay([BAGA, { ...BAGA, id: "sunset", label: "Sunset spot" }, FORT]));
  await expect(travel(page, DAY_1, "Fort Aguada")).toHaveAccessibleName(/ min, .* km$/);
  const gap = gapBefore(page, DAY_1, "Sunset spot");
  await expect(gap.getByRole("button")).toHaveCount(1);
  await expect(gap.getByRole("button", { name: "Add a place before Sunset spot" })).toBeVisible();
  await expect(gap).toHaveText("");
});

test("a place added in the middle of a customized leg removes the customization", async ({
  page,
}) => {
  const commute = { mode: "WALK" as const, customLabel: "Beach path", customMinutes: 90 };
  await openPlanner(page, {
    ...PLANNED_TRIP,
    commutes: { "fake-baga-beach:fake-fort-aguada": commute },
  });
  await expect(travel(page, DAY_1, "Fort Aguada")).toHaveAccessibleName(/: Beach path, 1 hr 30 min$/);
  await (await findPlace(page, DAY_1, "Fort Aguada", "Spice Farm")).click();
  await expect(travel(page, DAY_1, "Spice Farm")).toHaveAccessibleName(
    /^Travel from Baga Beach to Spice Farm: Drive, .* min, .* km$/,
  );
  await expect(travel(page, DAY_1, "Fort Aguada")).toHaveAccessibleName(
    /^Travel from Spice Farm to Fort Aguada: Drive, .* min, .* km$/,
  );
  expect((await savedTrip(page)).commutes).toEqual({});
});

test("each way to travel gives its own time", async ({ page }) => {
  await openPlanner(page);
  const connector = travel(page, DAY_1, "Fort Aguada");
  await expect(connector).toHaveAccessibleName(DRIVE_TO_FORT);
  for (const { mode, time } of [
    { mode: "Transit", time: "18 min" },
    { mode: "Walk", time: "1 hr 29 min" },
    { mode: "Bike", time: "30 min" },
    { mode: "Drive", time: "11 min" },
  ]) {
    const { dialog, save } = await openTravel(page, connector);
    await dialog.getByRole("radio", { name: mode }).check();
    await save.click();
    await expect(connector).toHaveAccessibleName(
      `Travel from Baga Beach to Fort Aguada: ${mode}, ${time}, 7.4 km`,
    );
    await expect(connector).toHaveText(time);
  }
});

test("every connector of a 30-day trip stops loading", async ({ page }) => {
  await openPlanner(page, longTrip());
  // Every place but the first. No two neighbours are the same place.
  await expect(allTravel(page)).toHaveCount(299);
  await expect(calculating(page)).toHaveCount(0, { timeout: FAKE_SLOW_DELAY_MS + 10_000 });
  await expect(allTravel(page)).toHaveCount(299);
  expect(await horizontalOverflow(page)).toBe(0);
});

for (const { what, open, popUp } of [
  { what: "travel details are", open: openDetails, popUp: details },
  { what: "travel pop-up is", open: openTravel, popUp: (page: Page) => page.getByRole("dialog") },
]) {
  test(`open ${what} gone after visiting the dashboard`, async ({ page }) => {
    await openPlanner(page);
    // Leaves with Forward, because a click on a link would close the details first.
    await page.getByRole("navigation", { name: "View" }).getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL("/dashboard");
    await page.goBack();
    await expect(page).toHaveURL("/planner");

    const connector = travel(page, DAY_1, "Fort Aguada");
    await open(page, connector);
    await expect(popUp(page)).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL("/dashboard");
    await expect(popUp(page)).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL("/planner");
    await expect(connector).toBeVisible();
    await expect(popUp(page)).toHaveCount(0);
  });
}
