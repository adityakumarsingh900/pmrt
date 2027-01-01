import { expect, test, type Locator, type Page } from "@playwright/test";
import type { TripDoc } from "../../src/core/trip";
import { collectErrors, PLANNED_TRIP, savedTrip, store } from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 640 });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const DAY_2 = "Sunday 17 January";

type VisibleArea = { height: number; offsetTop: number; scale: number };

/** Playwright has no phone keyboard, so this stands in for the browser's report of one. */
async function fakeVisualViewport(page: Page) {
  await page.addInitScript(() => {
    const visible = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
      scale: 1,
    });
    Object.defineProperty(window, "visualViewport", { value: visible });
  });
}

async function setVisible(page: Page, visible: Partial<VisibleArea>) {
  await page.evaluate((values) => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("No visual viewport");
    const moved = values.height === undefined;
    Object.assign(viewport, values);
    viewport.dispatchEvent(new Event(moved ? "scroll" : "resize"));
  }, visible);
}

const KEYBOARD: VisibleArea = { height: 340, offsetTop: 0, scale: 1 };
const NO_KEYBOARD: VisibleArea = { height: 640, offsetTop: 0, scale: 1 };

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return box;
}

async function expectInside(locator: Locator, { height, offsetTop }: VisibleArea) {
  const box = await boxOf(locator);
  expect(box.y).toBeGreaterThanOrEqual(offsetTop);
  expect(box.y + box.height).toBeLessThanOrEqual(offsetTop + height);
}

/** Inside the visible part, and not scrolled out of the pop-up's content. */
async function expectShown(locator: Locator, visible: VisibleArea) {
  await expectInside(locator, visible);
  await expect(locator).toBeInViewport({ ratio: 1 });
}

/** The pop-up and each of its footer buttons, which share one row. */
async function expectFits(dialog: Locator, visible: VisibleArea, footer: string[]) {
  await expectInside(dialog, visible);
  const rows = new Set<number>();
  for (const name of footer) {
    await expectShown(button(dialog, name), visible);
    const { y, height } = await boxOf(button(dialog, name));
    expect(height).toBeGreaterThanOrEqual(44);
    rows.add(y);
  }
  expect(rows.size).toBe(1);
  const overflow = await dialog.evaluate((element) =>
    Math.max(
      ...[element, ...element.querySelectorAll("div, form")].map(
        (part) => part.scrollWidth - part.clientWidth,
      ),
    ),
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("the edit pop-up stays above the keyboard, and returns to normal after it", async ({
  page,
}) => {
  await fakeVisualViewport(page);
  await openPlanner(page);
  await button(page, "Edit Old Goa Church").tap();
  const dialog = page.getByRole("dialog", { name: "Edit place" });
  const name = dialog.getByRole("textbox", { name: "Name" });
  const note = dialog.getByRole("textbox", { name: "Note" });
  await expect(name).toBeFocused();
  const before = await boxOf(dialog);
  const footer = ["Delete", "Cancel", "Save"];

  await setVisible(page, KEYBOARD);
  await expectFits(dialog, KEYBOARD, footer);
  await expectShown(name, KEYBOARD);
  const short = await boxOf(dialog);
  expect(short.y + short.height / 2).toBeCloseTo(170, 0);

  // iPhones also move the visible part down the page.
  const moved = { ...KEYBOARD, offsetTop: 200 };
  await setVisible(page, { offsetTop: 200 });
  await expectFits(dialog, moved, footer);
  await note.focus();
  await setVisible(page, KEYBOARD);
  await expectShown(note, KEYBOARD);

  await setVisible(page, NO_KEYBOARD);
  expect(await boxOf(dialog)).toEqual(before);

  await setVisible(page, KEYBOARD);
  await note.fill("Closed on Mondays");
  await button(dialog, "Save").tap();
  await expect(dialog).toHaveCount(0);
  expect((await savedTrip(page)).days[1].stops[0].note).toBe("Closed on Mondays");
});

test("a place can be searched, picked and added above the keyboard", async ({ page }) => {
  await fakeVisualViewport(page);
  await openPlanner(page);
  await button(page, "Add a place before Spice Farm").tap();
  const dialog = page.getByRole("dialog", { name: `Add a place to ${DAY_2}` });
  await setVisible(page, KEYBOARD);
  await expectFits(dialog, KEYBOARD, ["Cancel", "Add your own card"]);

  const search = dialog.getByRole("combobox", { name: "Search for a place" });
  await search.fill("Hampi");
  const result = dialog.getByRole("option", { name: "Hampi" }).first();
  // Before any tap, which would scroll to it.
  await expect(result).toBeInViewport({ ratio: 1 });
  await expectShown(result, KEYBOARD);
  await expectShown(search, KEYBOARD);
  await result.tap();

  const name = dialog.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await expectShown(name, KEYBOARD);
  await expectFits(dialog, KEYBOARD, ["Back to search", "Add place"]);
  await button(dialog, "Add place").tap();
  await expect(button(page, "Edit Hampi")).toBeFocused();
});

test("your own card can be added above the keyboard", async ({ page }) => {
  await fakeVisualViewport(page);
  await openPlanner(page);
  await button(page, "Add a place before Spice Farm").tap();
  const dialog = page.getByRole("dialog");
  await setVisible(page, KEYBOARD);
  await button(dialog, "Add your own card").tap();
  const name = dialog.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await expectShown(name, KEYBOARD);
  await expectFits(dialog, KEYBOARD, ["Back to search", "Add card"]);
  await name.fill("Aunt's house");
  await button(dialog, "Add card").tap();
  await expect(button(page, "Edit Aunt's house")).toBeFocused();
});

test("the travel pop-up fits above the keyboard, also with its reset button", async ({ page }) => {
  await fakeVisualViewport(page);
  await openPlanner(page, {
    ...PLANNED_TRIP,
    commutes: {
      "fake-old-goa-church:fake-spice-farm": { mode: "DRIVE", customLabel: "Ferry" },
    },
  });
  await page.getByRole("button", { name: /^Travel from Old Goa Church to Spice Farm/ }).tap();
  await button(page, "Change travel").tap();
  const dialog = page.getByRole("dialog", { name: "Change travel" });
  await setVisible(page, KEYBOARD);
  const footer = ["Reset to Drive", "Cancel", "Save"];
  await expectFits(dialog, KEYBOARD, footer);
  await setVisible(page, NO_KEYBOARD);
  await expectFits(dialog, NO_KEYBOARD, footer);
  await setVisible(page, KEYBOARD);
  for (const label of ["Label", "Hours", "Minutes"]) {
    await dialog.getByRole("textbox", { name: label }).focus();
    await expectShown(dialog.getByRole("textbox", { name: label }), KEYBOARD);
  }
  await dialog.getByRole("textbox", { name: "Minutes" }).fill("45");
  await button(dialog, "Save").tap();
  await expect(
    page.getByRole("button", { name: /^Travel from Old Goa Church to Spice Farm: .*45 min/ }),
  ).toBeVisible();
});

test("the delete confirmation above the edit pop-up fits above the keyboard too", async ({
  page,
}) => {
  await fakeVisualViewport(page);
  await openPlanner(page);
  await button(page, "Edit Old Goa Church").tap();
  const edit = page.getByRole("dialog", { name: "Edit place" });
  await setVisible(page, KEYBOARD);
  await button(edit, "Delete").tap();
  const confirmation = page.getByRole("dialog", { name: "Delete Old Goa Church?" });
  // It opened with the keyboard already there.
  await expectFits(confirmation, KEYBOARD, ["Keep place", "Delete"]);

  const moved = { height: 300, offsetTop: 150, scale: 1 };
  await setVisible(page, moved);
  await expectFits(confirmation, moved, ["Keep place", "Delete"]);
  await button(confirmation, "Keep place").tap();
  await expect(confirmation).toHaveCount(0);
  // The pop-up underneath moved as well, and still follows.
  await expectInside(edit, moved);
  await setVisible(page, KEYBOARD);
  await expectFits(edit, KEYBOARD, ["Delete", "Cancel", "Save"]);
});

test("zooming in does not change a pop-up's size", async ({ page }) => {
  await fakeVisualViewport(page);
  await openPlanner(page);
  await button(page, "Edit Old Goa Church").tap();
  const dialog = page.getByRole("dialog", { name: "Edit place" });
  const before = await boxOf(dialog);
  await setVisible(page, { height: 320, offsetTop: 160, scale: 2 });
  expect(await boxOf(dialog)).toEqual(before);
});

test("every pop-up fits a small phone without a keyboard", async ({ page }) => {
  await openPlanner(page);
  const dialog = page.getByRole("dialog");

  await button(page, "Add a place before Spice Farm").tap();
  await expectFits(dialog, NO_KEYBOARD, ["Cancel", "Add your own card"]);
  await button(dialog, "Add your own card").tap();
  await expectFits(dialog, NO_KEYBOARD, ["Back to search", "Add card"]);
  await button(dialog, "Back to search").tap();
  await dialog.getByRole("combobox").fill("Hampi");
  await dialog.getByRole("option", { name: "Hampi" }).first().tap();
  await expectFits(dialog, NO_KEYBOARD, ["Back to search", "Add place"]);
  await button(dialog, "Close").tap();

  await button(page, "Edit Old Goa Church").tap();
  await expectFits(dialog, NO_KEYBOARD, ["Delete", "Cancel", "Save"]);
  await button(dialog, "Cancel").tap();

  await button(page, "Delete Old Goa Church").tap();
  await expectFits(dialog, NO_KEYBOARD, ["Keep place", "Delete"]);
  await button(dialog, "Keep place").tap();

  await page.getByRole("button", { name: /^Travel from Old Goa Church to Spice Farm/ }).tap();
  await button(page, "Change travel").tap();
  await expectFits(dialog, NO_KEYBOARD, ["Cancel", "Save"]);
});
