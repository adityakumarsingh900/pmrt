import { expect, test } from "@playwright/test";

test("home page loads without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Itinerary Studio");
  await expect(page.getByRole("heading", { level: 1, name: "Itinerary Studio" })).toBeAttached();
  expect(errors).toEqual([]);
});
