import { expect, test, type Page } from "@playwright/test";
import { createDefaultChecklist } from "../../src/core/checklist";
import { collectErrors, horizontalOverflow, PLANNED_TRIP, savedTrip, store, TODAY } from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const notes = (page: Page) => page.getByRole("textbox", { name: "Trip notes", exact: true });
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

async function openDashboard(page: Page) {
  let count = 0;
  const checklist = createDefaultChecklist(() => `item-${++count}`);
  await store(page, JSON.stringify({ ...PLANNED_TRIP, checklist }));
  await page.goto("/dashboard");
  // It appears once travel times have loaded, and moves everything below it.
  await expect(section(page, "Needs a look")).toBeVisible();
  await expect(notes(page)).toHaveValue("Bring sunscreen");
}

async function boxOf(page: Page, name: string) {
  const box = await section(page, name).boundingBox();
  if (!box) throw new Error(`${name} is not visible`);
  return box;
}

test("text typed just before a refresh is kept exactly", async ({ page }) => {
  await openDashboard(page);
  await notes(page).press("ControlOrMeta+a");
  await page.keyboard.type("Carry cash\n\nCall the lodge  ");
  await page.reload();
  await expect(notes(page)).toHaveValue("Carry cash\n\nCall the lodge  ");
});

test("notes stay after switching views, and after Undo in the planner", async ({ page }) => {
  await openDashboard(page);
  await notes(page).fill("Carry cash");

  await view(page, "Planner").click();
  const confirmStay = page.getByRole("button", { name: "I'm staying here", exact: true });
  await confirmStay.click();
  await expect(confirmStay).toHaveCount(0);
  await view(page, "Dashboard").click();
  await expect(notes(page)).toHaveValue("Carry cash");
  // After the trip edit, so Undo goes back to a trip with the older notes.
  await notes(page).fill("Carry cash and cards");

  await view(page, "Planner").click();
  await page.getByRole("banner").getByRole("button", { name: "Undo", exact: true }).click();
  await expect(confirmStay).toBeVisible();
  await view(page, "Dashboard").click();
  await expect(notes(page)).toHaveValue("Carry cash and cards");
  expect((await savedTrip(page)).notes).toBe("Carry cash and cards");
});

test("beside the checklist and equally high at 1440 px", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDashboard(page);
  const checklist = await boxOf(page, "Packing checklist");
  const tripNotes = await boxOf(page, "Trip notes");
  expect(tripNotes.x).toBeGreaterThan(checklist.x + checklist.width);
  expect(tripNotes.y).toBeCloseTo(checklist.y, 0);
  expect(tripNotes.height).toBeCloseTo(checklist.height, 0);
  expect(checklist.width / tripNotes.width).toBeCloseTo(1.9, 1);

  // Fills its panel: only the panel's 24 px padding is left below it.
  const field = await notes(page).boundingBox();
  expect(field?.height).toBeGreaterThanOrEqual(200);
  expect(field && field.y + field.height).toBeCloseTo(tripNotes.y + tripNotes.height - 24, 0);
});

test("below the checklist at 360 px, and a long word does not scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDashboard(page);
  const checklist = await boxOf(page, "Packing checklist");
  const tripNotes = await boxOf(page, "Trip notes");
  expect(tripNotes.y).toBeGreaterThan(checklist.y + checklist.height);
  expect(tripNotes.x).toBeCloseTo(checklist.x, 0);
  expect((await notes(page).boundingBox())?.height).toBeGreaterThanOrEqual(150);

  await notes(page).fill("Sunscreen".repeat(30));
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await notes(page).evaluate((field) => field.scrollWidth - field.clientWidth)).toBe(0);
});
