import { expect, test, type Page } from "@playwright/test";
import { MIN_SEARCH_LENGTH, SEARCH_DELAY_MS } from "../../src/components/place-search/use-place-search";
import { FAKE_DELAY_MS, FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";

async function openPanelDemo(page: Page) {
  await page.goto("/dev/components");
  const demo = page.getByRole("form", { name: "Place search on a panel" });
  return { demo, input: demo.getByRole("combobox"), options: demo.getByRole("option") };
}

test("a search starts at 3 characters, not counting spaces", async ({ page }) => {
  const { demo, input, options } = await openPanelDemo(page);
  expect(MIN_SEARCH_LENGTH).toBe(3);

  await input.fill(" go ");
  // Longer than a whole search takes.
  await page.waitForTimeout(SEARCH_DELAY_MS + FAKE_DELAY_MS + 300);
  await expect(demo.getByRole("status")).toBeEmpty();
  await expect(options).toHaveCount(0);

  await input.fill("goa");
  await expect(demo.getByRole("status")).toHaveText("Searching");
  await expect(options.first()).toBeVisible();
});

test("arrow keys move through the results and wrap, and Enter picks", async ({ page }) => {
  const { demo, input, options } = await openPanelDemo(page);
  await expect(input).toHaveAttribute("aria-expanded", "false");

  await input.fill("goa");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  const active = demo.getByRole("option", { selected: true });
  await expect(active).toHaveCount(1);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");

  await input.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(options.last()).toBeInViewport();
  const lastId = await options.last().getAttribute("id");
  await expect(input).toHaveAttribute("aria-activedescendant", lastId ?? "");

  await input.press("ArrowDown");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await input.press("ArrowDown");
  await expect(active).toHaveCount(1);
  await expect(active).toContainText("Goa Airport");
  await expect(input).toBeFocused();

  await input.press("Enter");
  await expect(demo.getByText("Picked: Goa Airport, Dabolim, Goa, India")).toBeVisible();
  await expect(options).toHaveCount(0);
  await expect(input).toHaveValue("Goa Airport");
});

test("a click picks a result and keeps focus in the field", async ({ page }) => {
  const { demo, input, options } = await openPanelDemo(page);
  await input.fill("goa");
  await options.filter({ hasText: "Baga Beach" }).click();

  await expect(demo.getByText("Picked: Baga Beach, Baga, Goa, India")).toBeVisible();
  await expect(options).toHaveCount(0);
  await expect(input).toBeFocused();
});

test("Enter submits the form only when nothing is searching or listed", async ({ page }) => {
  const { demo, input } = await openPanelDemo(page);
  await input.fill("slow");
  await expect(demo.getByRole("status")).toHaveText("Searching");
  await input.press("Enter");

  await input.fill("hampi");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await input.press("Enter");
  await expect(demo.getByText("Picked: Hampi, Hampi, Karnataka, India")).toBeVisible();
  await expect(demo.getByText("Submits: 0")).toBeVisible();

  await input.press("Enter");
  await expect(demo.getByText("Submits: 1")).toBeVisible();
});

test("a failed search can be tried again", async ({ page }) => {
  const { demo, input } = await openPanelDemo(page);
  await input.fill("fail");
  await expect(demo.getByRole("alert")).toHaveText(
    "Search isn't working right now. Check your connection and try again.",
  );

  await demo.getByRole("button", { name: "Try again" }).click();
  await expect(demo.getByRole("status")).toHaveText("Searching");
  await expect(input).toBeFocused();
  await expect(demo.getByRole("alert")).toBeVisible();
});

test("a search without results says so", async ({ page }) => {
  const { demo, input } = await openPanelDemo(page);
  await input.fill("zzz");
  const status = demo.getByRole("status");
  await expect(status).toContainText("No places found");
  await expect(status).toContainText("Check the spelling, or try a nearby city.");
});

test("a late answer never replaces a newer one", async ({ page }) => {
  const { demo, input, options } = await openPanelDemo(page);
  await input.fill("slow");
  // Lets the slow request start before it is replaced.
  await page.waitForTimeout(SEARCH_DELAY_MS + 200);
  await expect(demo.getByRole("status")).toHaveText("Searching");

  await input.fill("hampi");
  await expect(options.first()).toBeVisible();
  const hampi = await options.allTextContents();
  expect(hampi.every((text) => text.includes("Hampi"))).toBe(true);

  await page.waitForTimeout(FAKE_SLOW_DELAY_MS);
  expect(await options.allTextContents()).toEqual(hampi);
});

test("leaving the field closes the list, and a click opens it again", async ({ page }) => {
  const { input, options } = await openPanelDemo(page);
  await input.fill("goa");
  await expect(options.first()).toBeVisible();

  await input.press("Tab");
  await expect(input).not.toBeFocused();
  await expect(options).toHaveCount(0);

  await input.click();
  await expect(options.first()).toBeVisible();
});

test("Escape closes the list first and the pop-up second", async ({ page }) => {
  await page.goto("/dev/components");
  await page.getByRole("button", { name: "Open place search" }).click();
  const dialog = page.getByRole("dialog", { name: "Find a place" });
  const input = dialog.getByRole("combobox", { name: "Place" });

  await input.fill("goa");
  await expect(dialog.getByRole("listbox")).toBeInViewport({ ratio: 1 });
  await input.press("Escape");
  await expect(dialog.getByRole("listbox")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(input).toHaveValue("goa");

  await input.press("Escape");
  await expect(dialog).toBeHidden();
});
