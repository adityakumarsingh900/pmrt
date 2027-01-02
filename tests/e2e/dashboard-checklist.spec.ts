import { expect, test, type Locator, type Page } from "@playwright/test";
import { CHECKLIST_CATEGORIES, createDefaultChecklist } from "../../src/core/checklist";
import type { ChecklistItem } from "../../src/core/trip";
import { collectErrors, horizontalOverflow, PLANNED_TRIP, savedTrip, store, TODAY } from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const section = (page: Page) => page.getByRole("region", { name: "Packing checklist", exact: true });
const category = (page: Page, name: string) =>
  section(page).getByRole("group", { name, exact: true });
const checkbox = (page: Page, name: string) =>
  section(page).getByRole("checkbox", { name, exact: true });
const button = (within: Page | Locator, name: string) =>
  within.getByRole("button", { name, exact: true });
const newItem = (page: Page) => section(page).getByRole("textbox", { name: "New item", exact: true });
const resetDialog = (page: Page) => page.getByRole("dialog", { name: "Reset the checklist?" });
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

/** The default list, with the ids "item-1" to "item-12". */
function defaultList(): ChecklistItem[] {
  let count = 0;
  return createDefaultChecklist(() => `item-${++count}`);
}

const withoutIds = (items: ChecklistItem[]) =>
  items.map(({ category, label, done }) => ({ category, label, done }));

async function openDashboard(page: Page, checklist: ChecklistItem[]) {
  await store(page, JSON.stringify({ ...PLANNED_TRIP, checklist }));
  await page.goto("/dashboard");
  // It appears once travel times have loaded, and moves everything below it.
  await expect(page.getByRole("region", { name: "Needs a look", exact: true })).toBeVisible();
  await expect(section(page)).toBeVisible();
}

const expectProgress = (page: Page, percent: number) =>
  expect(section(page).getByText(/% packed$/)).toHaveText(`${percent}% packed`);

/** With a mouse, the button shows only while the mouse is over its item. */
async function removeItem(page: Page, name: string) {
  await checkbox(page, name).hover();
  await button(section(page), `Remove ${name}`).click();
}

test("progress follows the ticks, and rounds down", async ({ page }) => {
  await openDashboard(page, defaultList().slice(0, 3));
  await expectProgress(page, 0);
  await checkbox(page, "ID or passport").check();
  await expectProgress(page, 33);
  await checkbox(page, "Tickets and bookings").check();
  await expectProgress(page, 66);
  await checkbox(page, "Phone charger").check();
  await expectProgress(page, 100);
  await checkbox(page, "ID or passport").uncheck();
  await expectProgress(page, 66);
});

test("an empty list is 0% packed, and every category still offers Add item", async ({ page }) => {
  await openDashboard(page, []);
  await expectProgress(page, 0);
  await expect(section(page).getByRole("group")).toHaveCount(CHECKLIST_CATEGORIES.length);
  for (const name of CHECKLIST_CATEGORIES) {
    await expect(button(category(page, name), `Add item to ${name}`)).toBeVisible();
  }
});

test("a refresh keeps ticks, added items and removed items", async ({ page }) => {
  await openDashboard(page, defaultList());
  await checkbox(page, "Cash").check();
  await removeItem(page, "Power bank");
  await button(section(page), "Add item to Documents").click();
  await newItem(page).fill("  Travel insurance ");
  await button(section(page), "Add").click();
  await expect(newItem(page)).toHaveValue("");
  await expect(newItem(page)).toBeFocused();

  async function expectChanges() {
    await expect(checkbox(page, "Cash")).toBeChecked();
    await expect(checkbox(page, "Power bank")).toHaveCount(0);
    await expect(category(page, "Documents").getByRole("checkbox")).toHaveCount(3);
    await expect(category(page, "Documents").getByRole("checkbox").last()).toHaveAccessibleName(
      "Travel insurance",
    );
    await expectProgress(page, 8);
  }
  await expectChanges();
  await page.reload();
  await expectChanges();
});

test("cancelling the reset changes nothing, and confirming brings back the default list", async ({
  page,
}) => {
  const checklist: ChecklistItem[] = [
    ...defaultList()
      .slice(2)
      .map((item) => ({ ...item, done: true })),
    { id: "own", category: "Health", label: "Sunscreen", done: false },
  ];
  await openDashboard(page, checklist);
  const reset = button(section(page), "Reset list");

  await reset.click();
  await expect(button(resetDialog(page), "Keep list")).toBeFocused();
  await button(resetDialog(page), "Keep list").click();
  await expect(resetDialog(page)).toHaveCount(0);
  await expect(reset).toBeFocused();
  await reset.click();
  await page.keyboard.press("Escape");
  await expect(resetDialog(page)).toHaveCount(0);
  expect((await savedTrip(page)).checklist).toEqual(checklist);

  await reset.click();
  await button(resetDialog(page), "Reset").click();
  await expect(resetDialog(page)).toHaveCount(0);
  await expect(reset).toBeFocused();
  await expect(section(page).getByRole("checkbox")).toHaveCount(12);
  await expectProgress(page, 0);
  expect(withoutIds((await savedTrip(page)).checklist)).toEqual(withoutIds(defaultList()));
});

test("Undo in the planner keeps the checklist", async ({ page }) => {
  await openDashboard(page, defaultList());
  await view(page, "Planner").click();
  await button(page, "I'm staying here").click();
  await view(page, "Dashboard").click();
  await checkbox(page, "Cash").check();
  await button(section(page), "Add item to Finance").click();
  await newItem(page).fill("Coins");
  await newItem(page).press("Enter");
  await expect(checkbox(page, "Coins")).toBeVisible();

  await view(page, "Planner").click();
  await button(page.getByRole("banner"), "Undo").click();
  await expect(button(page, "I'm staying here")).toBeVisible();
  await view(page, "Dashboard").click();
  await expect(checkbox(page, "Cash")).toBeChecked();
  await expect(checkbox(page, "Coins")).toBeVisible();
});

test("the keyboard can tick, add and remove, and focus stays close", async ({ page }) => {
  await openDashboard(page, defaultList());
  const { keyboard } = page;
  const addToFinance = button(section(page), "Add item to Finance");

  await checkbox(page, "Cards").focus();
  await keyboard.press("Space");
  await expect(checkbox(page, "Cards")).toBeChecked();

  await keyboard.press("Tab");
  await expect(button(section(page), "Remove Cards")).toBeFocused();
  await keyboard.press("Tab");
  await expect(addToFinance).toBeFocused();
  await keyboard.press("Enter");
  await expect(newItem(page)).toBeFocused();
  for (const item of ["Coins", "Travel card"]) {
    await keyboard.type(item);
    await keyboard.press("Enter");
    await expect(checkbox(page, item)).toBeVisible();
    await expect(newItem(page)).toHaveValue("");
    await expect(newItem(page)).toBeFocused();
  }
  await keyboard.press("Escape");
  await expect(newItem(page)).toHaveCount(0);
  await expect(addToFinance).toBeFocused();

  // Cash, Cards, Coins, Travel card. Focus goes to the next one, and from the last one to the previous.
  for (const [removed, focused] of [
    ["Cards", "Coins"],
    ["Travel card", "Coins"],
    ["Cash", "Coins"],
  ]) {
    await button(section(page), `Remove ${removed}`).press("Enter");
    await expect(checkbox(page, removed)).toHaveCount(0);
    await expect(checkbox(page, focused)).toBeFocused();
  }
  await button(section(page), "Remove Coins").press("Enter");
  await expect(addToFinance).toBeFocused();
  await expect(category(page, "Finance").getByRole("checkbox")).toHaveCount(0);

  await keyboard.press("Enter");
  await keyboard.type("Cash");
  await keyboard.press("Enter");
  await expect(category(page, "Finance").getByRole("checkbox")).toHaveAccessibleName("Cash");
});

test("removing the last item while adding moves focus to the field", async ({ page }) => {
  await openDashboard(page, defaultList().slice(0, 1));
  await button(section(page), "Add item to Documents").click();
  await button(section(page), "Remove ID or passport").press("Enter");
  await expect(newItem(page)).toBeFocused();
});

test("a blank item is not added and shows an error", async ({ page }) => {
  await openDashboard(page, defaultList());
  await button(section(page), "Add item to Health").click();
  await newItem(page).fill("   ");
  await button(section(page), "Add").click();
  await expect(newItem(page)).toHaveAccessibleDescription("Enter an item");
  await expect(newItem(page)).toBeFocused();
  expect((await savedTrip(page)).checklist).toEqual(defaultList());

  await newItem(page).fill("Sunscreen");
  await expect(newItem(page)).toHaveAccessibleDescription("");
});

test("Escape while an input method is composing keeps the field open", async ({ page }) => {
  await openDashboard(page, defaultList());
  await button(section(page), "Add item to Health").click();
  await newItem(page).fill("Sun");
  await newItem(page).dispatchEvent("keydown", { key: "Escape", isComposing: true });
  await expect(newItem(page)).toHaveValue("Sun");
  await newItem(page).press("Escape");
  await expect(newItem(page)).toHaveCount(0);
});

test("only one field is open, and leaving the page closes it and the reset", async ({ page }) => {
  await openDashboard(page, defaultList());
  await button(section(page), "Add item to Documents").click();
  await newItem(page).fill("Visa");
  await button(section(page), "Add item to Health").click();
  await expect(newItem(page)).toHaveCount(1);
  await expect(category(page, "Health").getByRole("textbox")).toBeFocused();
  await expect(newItem(page)).toHaveValue("");

  await button(section(page), "Cancel").click();
  await expect(button(section(page), "Add item to Health")).toBeFocused();
  await button(section(page), "Add item to Health").click();
  await view(page, "Planner").click();
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
  await view(page, "Dashboard").click();
  await expect(section(page)).toBeVisible();
  await expect(newItem(page)).toHaveCount(0);

  // Back, because the open pop-up covers the links.
  await button(section(page), "Reset list").click();
  await expect(resetDialog(page)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
  await view(page, "Dashboard").click();
  await expect(section(page)).toBeVisible();
  await expect(resetDialog(page)).toHaveCount(0);
});

test("long names wrap at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openDashboard(page, [
    { id: "words", category: "Documents", label: "Printed hotel confirmation ".repeat(5).trim(), done: true },
    { id: "word", category: "Health", label: "Sunscreen".repeat(12), done: false },
  ]);
  await button(section(page), "Add item to Health").click();
  await expect(newItem(page)).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
  const edge = await section(page).evaluate((element) => element.getBoundingClientRect().right);
  for (const remove of await section(page).getByRole("button", { name: /^Remove / }).all()) {
    const box = await remove.boundingBox();
    expect(box && box.x + box.width).toBeLessThanOrEqual(edge);
  }
});

test("everything is big enough to tap", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only touch screens need 44 px");
  await openDashboard(page, defaultList());
  await button(section(page), "Add item to Health").click();
  const targets = [
    ...(await section(page).locator("label:has(input[type=checkbox])").all()),
    ...(await section(page).getByRole("button").all()),
    newItem(page),
  ];
  // 12 items with a remove button, 5 "Add item" buttons, "Add", "Cancel", "Reset list" and the field.
  expect(targets).toHaveLength(33);
  for (const target of targets) {
    const box = await target.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
  await expect(button(section(page), "Remove Cash").locator("..")).toHaveCSS("opacity", "1");
});
