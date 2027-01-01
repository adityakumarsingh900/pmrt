import { expect, test, type Page } from "@playwright/test";

async function openDemo(page: Page, name: string) {
  await page.goto("/dev/components");
  const demo = page.getByRole("group", { name, exact: true });
  const submitted = demo.getByText("Submitted:");
  return {
    demo,
    choice: (label: string) => demo.getByRole("radio", { name: label, exact: true }),
    label: demo.getByRole("textbox", { name: "Label" }),
    hours: demo.getByRole("textbox", { name: "Hours" }),
    minutes: demo.getByRole("textbox", { name: "Minutes" }),
    submit: demo.getByRole("button", { name: "Submit travel" }),
    submitted: (values: object) =>
      expect(submitted).toHaveText(`Submitted: ${JSON.stringify(values)}`),
    nothingSubmitted: () => expect(submitted).toHaveText("Submitted: nothing"),
  };
}

const DRIVE = "Travel by car";
const LABELLED = "Travel with a label";
const CUSTOM_CARD = "Travel to a custom card";

const EMPTY_ERROR = "Enter a label or a travel time";

test("a leg without changes starts with its mode and no custom fields", async ({ page }) => {
  const form = await openDemo(page, DRIVE);
  await expect(form.demo.getByRole("group", { name: "How are you travelling?" })).toBeVisible();
  await expect(form.demo.getByRole("radio")).toHaveCount(5);
  await expect(form.choice("Drive")).toBeChecked();
  await expect(form.demo.getByRole("textbox")).toHaveCount(0);
});

for (const { label, mode } of [
  { label: "Drive", mode: "DRIVE" },
  { label: "Transit", mode: "TRANSIT" },
  { label: "Walk", mode: "WALK" },
  { label: "Bike", mode: "BICYCLE" },
]) {
  test(`${label} replaces a custom label and submits only the mode`, async ({ page }) => {
    const form = await openDemo(page, LABELLED);
    await expect(form.choice("Custom")).toBeChecked();
    await form.choice(label).click();
    await expect(form.choice(label)).toBeChecked();
    await form.submit.click();
    await form.submitted({ mode });
  });
}

test("a label can be submitted without a time, and with one", async ({ page }) => {
  const form = await openDemo(page, LABELLED);
  await expect(form.label).toHaveValue("Overnight ferry");
  await expect(form.hours).toHaveValue("");
  await expect(form.minutes).toHaveValue("");
  await form.submit.click();
  await form.submitted({ mode: "DRIVE", customLabel: "Overnight ferry" });

  await form.hours.fill("1");
  await form.minutes.fill("25");
  await form.submit.click();
  await form.submitted({ mode: "DRIVE", customLabel: "Overnight ferry", customMinutes: 85 });
});

test("custom values stay while the user tries a mode", async ({ page }) => {
  const form = await openDemo(page, DRIVE);
  await form.choice("Custom").click();
  await form.label.fill("Ferry");
  await form.hours.fill("9");
  await form.minutes.fill("30");
  await form.choice("Walk").click();
  await expect(form.label).toHaveCount(0);

  await form.choice("Custom").click();
  await expect(form.label).toHaveValue("Ferry");
  await expect(form.hours).toHaveValue("9");
  await expect(form.minutes).toHaveValue("30");
});

test("an empty custom choice is refused until the user types", async ({ page }) => {
  const form = await openDemo(page, DRIVE);
  await form.choice("Custom").click();
  await form.submit.click();
  await expect(form.label).toBeFocused();
  await expect(form.label).toHaveAttribute("aria-invalid", "true");
  await expect(form.label).toHaveAccessibleDescription(new RegExp(EMPTY_ERROR));
  await form.nothingSubmitted();

  // Any of the three fields solves it.
  await form.minutes.fill("90");
  await expect(form.demo.getByText(EMPTY_ERROR)).toHaveCount(0);
  await form.submit.click();
  await form.submitted({ mode: "DRIVE", customMinutes: 90 });
});

test("a number that is not allowed shows an error on its own field", async ({ page }) => {
  const form = await openDemo(page, LABELLED);
  await form.hours.fill("1");
  await form.minutes.fill("2.5");
  await form.submit.click();
  await expect(form.minutes).toBeFocused();
  await expect(form.minutes).toHaveAccessibleDescription("Enter a whole number from 0 to 999");
  await expect(form.hours).not.toHaveAttribute("aria-invalid");
  await form.nothingSubmitted();

  await form.minutes.fill("25");
  await expect(form.minutes).not.toHaveAttribute("aria-invalid");
});

test("a custom card offers only the custom fields and says why", async ({ page }) => {
  const form = await openDemo(page, CUSTOM_CARD);
  await expect(form.demo.getByRole("radio")).toHaveCount(0);
  await expect(
    form.demo.getByText("Travel time can't be looked up for your own cards, so enter it here."),
  ).toBeVisible();
  await form.minutes.fill("0");
  await form.submit.click();
  await form.submitted({ mode: "DRIVE", customMinutes: 0 });
});
