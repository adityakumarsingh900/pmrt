import { expect, test, type Page } from "@playwright/test";
import {
  collectErrors,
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
const DAY_2_PLACES = ["Old Goa Church", "Spice Farm"];

const undoButton = (page: Page) => page.getByRole("button", { name: "Undo", exact: true });
const nameField = (page: Page) => page.getByRole("textbox", { name: "Trip name" });
const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const day2Cards = (page: Page) => placeCards(dayPanel(page, DAY_2));

async function openPlanner(page: Page) {
  await store(page, JSON.stringify(PLANNED_TRIP));
  await page.goto("/planner");
  await expect(nameField(page)).toBeVisible();
}

async function expectCanUndo(page: Page, canUndo: boolean) {
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", String(!canUndo));
}

async function addPreviousHotel(page: Page) {
  await dayPanel(page, DAY_2).getByRole("button", { name: "Back to Sea View Hotel" }).click();
  await expect(day2Cards(page)).toHaveText([...DAY_2_PLACES, "Sea View Hotel"]);
}

test("there is nothing to undo on a fresh load", async ({ page }) => {
  await openPlanner(page);
  await expectCanUndo(page, false);
  // Forced, because Playwright waits for an `aria-disabled` button to be enabled.
  await undoButton(page).click({ force: true });
  await expectCanUndo(page, false);
  await expect(day2Cards(page)).toHaveText(DAY_2_PLACES);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("undo brings a deleted card back to its place, and a refresh keeps it", async ({ page }) => {
  await openPlanner(page);
  const cards = placeCards(dayPanel(page, DAY_1));
  const places = ["Goa Airport", "Baga Beach", "Fort Aguada", "Sea View Hotel"];
  await expect(cards).toHaveText(places);

  await cards.nth(1).getByRole("button", { name: "Edit Baga Beach" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Delete Baga Beach?" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(cards).toHaveText(places.toSpliced(1, 1));

  await undoButton(page).click();
  await expect(cards).toHaveText(places);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);

  await page.reload();
  await expect(cards).toHaveText(places);
  await expectCanUndo(page, false);
});

test("undo reverts a new trip name", async ({ page }) => {
  await openPlanner(page);
  await nameField(page).fill("Beach week");
  await nameField(page).press("Enter");
  await expectCanUndo(page, true);
  expect((await savedTrip(page)).title).toBe("Beach week");

  await undoButton(page).click();
  await expect(nameField(page)).toHaveValue("Goa and Hampi");
  expect((await savedTrip(page)).title).toBe("Goa and Hampi");
});

test("undo while typing a name brings the old name back", async ({ page }) => {
  await openPlanner(page);
  await nameField(page).fill("Beach week");
  // Forced, because the button is enabled only once the press leaves the field and saves the name.
  await undoButton(page).click({ force: true });
  await expect(nameField(page)).toHaveValue("Goa and Hampi");
  await expectCanUndo(page, false);
  expect((await savedTrip(page)).title).toBe("Goa and Hampi");
});

test("undo reverses going back to a hotel", async ({ page }) => {
  await openPlanner(page);
  await addPreviousHotel(page);
  await undoButton(page).click();
  await expect(day2Cards(page)).toHaveText(DAY_2_PLACES);
  await expect(dayPanel(page, DAY_2)).toContainText("Where are you staying?");
});

test("the button keeps focus after the last undo", async ({ page }) => {
  await openPlanner(page);
  await addPreviousHotel(page);
  await undoButton(page).click();
  await expectCanUndo(page, false);
  await expect(undoButton(page)).toBeFocused();
});

test("the dashboard has no undo button, and a visit there keeps the history", async ({ page }) => {
  await openPlanner(page);
  await addPreviousHotel(page);

  const views = page.getByRole("navigation", { name: "View" });
  await views.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await expect(nameField(page)).toHaveCount(0);
  await expect(undoButton(page)).toHaveCount(0);

  await views.getByRole("link", { name: "Planner" }).click();
  await expect(page).toHaveURL("/planner");
  await undoButton(page).click();
  await expect(day2Cards(page)).toHaveText(DAY_2_PLACES);
});

test("the header fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openPlanner(page);
  await expect(undoButton(page)).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBe(0);
});
