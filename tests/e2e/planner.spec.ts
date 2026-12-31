import { expect, test, type Page } from "@playwright/test";
import { collectErrors, openHome, SAVED_TRIP, savedTrip, store } from "./helpers";

let errors: string[];

test.beforeEach(({ page }) => {
  errors = collectErrors(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const nameField = (page: Page) => page.getByRole("textbox", { name: "Trip name" });
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

async function openPlanner(page: Page, trip = SAVED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(nameField(page)).toBeVisible();
}

test("the header shows the name, destination, length and save status", async ({ page }) => {
  await openPlanner(page);
  await expect(nameField(page)).toHaveValue("Goa and Hampi");
  await expect(title(page, "Goa and Hampi")).toBeVisible();
  const header = page.getByRole("banner");
  await expect(header.getByText("Goa, 5 days", { exact: true })).toBeVisible();
  await expect(header.getByRole("status")).toHaveText("Saved on this device");
});

for (const { how, leave } of [
  { how: "Enter", leave: (page: Page) => page.keyboard.press("Enter") },
  { how: "leaving the field", leave: (page: Page) => page.keyboard.press("Tab") },
]) {
  test(`renaming with ${how} is saved and survives a refresh`, async ({ page }) => {
    await openPlanner(page);
    await nameField(page).fill("  Beach week ");
    expect((await savedTrip(page)).title).toBe("Goa and Hampi");
    await leave(page);
    await expect(nameField(page)).not.toBeFocused();
    await expect(nameField(page)).toHaveValue("Beach week");
    await expect(title(page, "Beach week")).toBeVisible();
    expect((await savedTrip(page)).title).toBe("Beach week");

    await page.reload();
    await expect(nameField(page)).toHaveValue("Beach week");
  });
}

for (const { what, text, key } of [
  { what: "Escape", text: "Beach week", key: "Escape" },
  { what: "a blank name", text: "   ", key: "Enter" },
]) {
  test(`${what} keeps the old name`, async ({ page }) => {
    await openPlanner(page);
    await nameField(page).fill(text);
    await page.keyboard.press(key);
    await expect(nameField(page)).not.toBeFocused();
    await expect(nameField(page)).toHaveValue("Goa and Hampi");
    expect(await savedTrip(page)).toEqual(SAVED_TRIP);
  });
}

test("visiting the name of a trip without a title does not store the fallback", async ({ page }) => {
  await openPlanner(page, { ...SAVED_TRIP, title: "" });
  await expect(nameField(page)).toHaveValue("Trip to Goa");
  await nameField(page).focus();
  await page.keyboard.press("Enter");
  await expect(nameField(page)).not.toBeFocused();
  expect((await savedTrip(page)).title).toBe("");
});

test("typing a name and reloading at once keeps the new name", async ({ page }) => {
  await openPlanner(page);
  await nameField(page).fill("Beach week");
  await page.reload();
  await expect(nameField(page)).toHaveValue("Beach week");
  expect((await savedTrip(page)).title).toBe("Beach week");
});

test("typing a name and pressing Back keeps the new name", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await openHome(page);
  await page.getByRole("link", { name: "Continue planning" }).click();
  await nameField(page).fill("Beach week");
  await page.goBack();
  await expect(page.getByRole("region", { name: "Saved trip" })).toContainText("Beach week");
  expect((await savedTrip(page)).title).toBe("Beach week");

  await page.goForward();
  await expect(nameField(page)).toHaveValue("Beach week");
});

test("the switch opens both views, which share the trip name", async ({ page }) => {
  await openPlanner(page);
  const views = page.getByRole("navigation", { name: "View" });
  const planner = views.getByRole("link", { name: "Planner" });
  const dashboard = views.getByRole("link", { name: "Dashboard" });
  await expect(planner).toHaveAttribute("aria-current", "page");
  await expect(dashboard).not.toHaveAttribute("aria-current");

  await nameField(page).fill("Beach week");
  await dashboard.click();
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("heading", { level: 2, name: "The dashboard is coming soon" }),
  ).toBeVisible();
  await expect(dashboard).toHaveAttribute("aria-current", "page");
  await expect(planner).not.toHaveAttribute("aria-current");
  await expect(nameField(page)).toHaveValue("Beach week");

  await nameField(page).fill("Temple week");
  await planner.click();
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("listitem")).toHaveCount(5);
  await expect(planner).toHaveAttribute("aria-current", "page");
  await expect(nameField(page)).toHaveValue("Temple week");
});

for (const path of ["/planner", "/dashboard"]) {
  test(`${path} without a trip goes to Home, and Back does not return to it`, async ({ page }) => {
    await page.goto("/dev/components");
    await page.goto(path);
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("form", { name: "New trip" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/dev/components");
  });
}

test("a trip created after the redirect opens in the planner", async ({ page }) => {
  await page.goto("/planner");
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Goa", exact: true }).click();
  await page.getByRole("button", { name: "Start planning" }).click();
  await expect(title(page, "Trip to Goa")).toBeVisible();
  // Next.js kept the empty planner from the redirect, which must not redirect again.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL("/planner");
});

test("the planner with an unreadable trip goes to Home, which explains it", async ({ page }) => {
  await store(page, '{"version":1,"title":');
  await page.goto("/planner");
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("status").filter({ hasText: "We couldn't open your saved trip" }),
  ).toBeVisible();
});
