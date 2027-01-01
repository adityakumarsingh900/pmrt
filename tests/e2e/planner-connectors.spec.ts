import { expect, test, type Locator, type Page } from "@playwright/test";
import type { TripDoc } from "../../src/core/trip";
import { collectErrors, PLANNED_TRIP, savedTrip, store } from "./helpers";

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

async function openTravel(page: Page, connector: Locator) {
  await connector.click();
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
