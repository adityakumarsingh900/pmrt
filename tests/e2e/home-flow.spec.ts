import { expect, test } from "@playwright/test";
import {
  collectErrors,
  expectDays,
  horizontalOverflow,
  openHome,
  SAVED_TRIP,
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

test("a new trip survives a refresh and can be continued from Home", async ({ page }) => {
  const { submit, card } = await openHome(page);
  await card("Goa").click();
  await submit.click();

  const title = page.getByRole("heading", { level: 1, name: "Trip to Goa" });
  const dates = ["Wednesday 30 December", "Thursday 31 December", "Friday 1 January"];
  await expect(page).toHaveURL("/planner");
  await expect(title).toBeVisible();
  await expectDays(page, dates);
  const created = await savedTrip(page);

  await page.reload();
  await expect(title).toBeVisible();
  await expectDays(page, dates);

  await page.goto("/");
  await expect(page.getByRole("region", { name: "Saved trip" })).toContainText("Trip to Goa");
  await page.getByRole("link", { name: "Continue planning" }).click();
  await expect(page).toHaveURL("/planner");
  await expect(title).toBeVisible();
  await expectDays(page, dates);
  expect(await savedTrip(page)).toEqual(created);
});

test("a trip without a date shows Day 1 to Day 3, also after a refresh", async ({ page }) => {
  const { form, submit, card } = await openHome(page);
  await form.getByRole("button", { name: "Clear start date" }).click();
  await card("Goa").click();
  await submit.click();

  await expect(page).toHaveURL("/planner");
  await expectDays(page, ["Day 1", "Day 2", "Day 3"]);

  await page.reload();
  await expectDays(page, ["Day 1", "Day 2", "Day 3"]);
  const trip = await savedTrip(page);
  expect(trip.days).toHaveLength(3);
  expect(trip).not.toHaveProperty("startDate");
});

test("the planner still opens when the browser refuses to save", async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage) throw new DOMException("Storage is full", "QuotaExceededError");
      setItem.call(this, name, value);
    };
  });
  const { submit, card } = await openHome(page);
  await card("Goa").click();
  await submit.click();

  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("heading", { level: 1, name: "Trip to Goa" })).toBeVisible();
  await expect(page.getByText("Couldn't save on this device", { exact: true })).toBeVisible();
  expect(await savedTrip(page)).toBeNull();
});

test("Home fits 320 px with a saved trip and an open results list", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await store(page, JSON.stringify(SAVED_TRIP));
  const { form, search } = await openHome(page);
  await expect(page.getByRole("region", { name: "Saved trip" })).toBeVisible();
  await search.fill("goa");
  await expect(form.getByRole("option").first()).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});
