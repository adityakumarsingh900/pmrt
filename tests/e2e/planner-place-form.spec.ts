import { expect, test, type Page } from "@playwright/test";
import { FAKE_DELAY_MS } from "../../src/providers/fake";
import { collectErrors } from "./helpers";

async function openDemo(page: Page, name: string) {
  await page.goto("/dev/components");
  const demo = page.getByRole("group", { name });
  return {
    demo,
    name: demo.getByRole("textbox", { name: "Name" }),
    note: demo.getByRole("textbox", { name: "Note" }),
    submit: demo.getByRole("button", { name: "Submit place" }),
    photo: demo.locator("img"),
    submitted: (values: object) =>
      expect(demo.getByText("Submitted:")).toHaveText(`Submitted: ${JSON.stringify(values)}`),
    nothingSubmitted: () =>
      expect(demo.getByText("Submitted:")).toHaveText("Submitted: nothing"),
  };
}

const KNOWN = "Form for a known place";
const FAILING = "Form for a failing place";
const CUSTOM = "Form for a custom place";

test("a place starts with its name, address and photo", async ({ page }) => {
  const { demo, name, note, photo } = await openDemo(page, KNOWN);
  await expect(name).toHaveValue("Goa");
  await expect(note).toHaveValue("");
  await expect(note).toHaveAccessibleDescription("Optional.");
  await expect(demo.getByText("Goa, India", { exact: true })).toBeVisible();

  await photo.scrollIntoViewIfNeeded();
  await expect(photo).toHaveAttribute("alt", "");
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test("the fields do not move when the details arrive", async ({ page }) => {
  // Holds back the page's timers, and with them the details.
  await page.clock.install();
  const { demo, name, photo } = await openDemo(page, KNOWN);
  const offset = async () => {
    const [outer, field] = [await demo.boundingBox(), await name.boundingBox()];
    return (field?.y ?? 0) - (outer?.y ?? 0);
  };
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.reload();
  await expect(photo).toHaveCount(0);
  const before = await offset();
  expect(before).toBeGreaterThan(160);

  await page.clock.runFor(FAKE_DELAY_MS + 100);
  await expect(photo).toHaveCount(1);
  expect(await offset()).toBe(before);
});

for (const { what, text } of [
  { what: "a blank name", text: "" },
  { what: "a name of only spaces", text: "   " },
]) {
  test(`${what} is refused until the user types`, async ({ page }) => {
    const form = await openDemo(page, KNOWN);
    await form.name.fill(text);
    await form.submit.click();
    await expect(form.name).toBeFocused();
    await expect(form.name).toHaveAttribute("aria-invalid", "true");
    await expect(form.name).toHaveAccessibleDescription("Enter a name");
    await form.nothingSubmitted();

    await form.name.fill("Beach");
    await expect(form.demo.getByText("Enter a name")).toHaveCount(0);
    await expect(form.name).not.toHaveAttribute("aria-invalid");
    await form.submit.click();
    await form.submitted({ label: "Beach" });
  });
}

test("the name and note are trimmed", async ({ page }) => {
  const form = await openDemo(page, KNOWN);
  await form.name.fill("  Goa with friends ");
  await form.note.fill("\n Bring water  \n");
  await form.submit.click();
  await form.submitted({ label: "Goa with friends", note: "Bring water" });
});

test("a blank note is left out", async ({ page }) => {
  const form = await openDemo(page, CUSTOM);
  await form.note.fill("  \n ");
  await form.submit.click();
  await form.submitted({ label: "Garden table" });
});

test("a custom card has no photo or address, and keeps a note with two lines", async ({ page }) => {
  const form = await openDemo(page, CUSTOM);
  await expect(form.note).toHaveValue("Table by the wall\nBring wine");
  await expect(form.photo).toHaveCount(0);
  await expect(form.demo.locator("form p")).toHaveText(["Optional."]);
  await form.submit.click();
  await form.submitted({ label: "Garden table", note: "Table by the wall\nBring wine" });
});

test("Enter submits from the name and adds a line in the note", async ({ page }) => {
  const form = await openDemo(page, KNOWN);
  await form.note.fill("One");
  await form.note.press("End");
  await form.note.press("Enter");
  await form.note.pressSequentially("Two");
  await expect(form.note).toHaveValue("One\nTwo");
  await form.nothingSubmitted();

  await form.name.press("Enter");
  await form.submitted({ label: "Goa", note: "One\nTwo" });
});

test("a place whose details fail has no image and can still be submitted", async ({ page }) => {
  const errors = collectErrors(page);
  const form = await openDemo(page, FAILING);
  // Longer than the lookup takes.
  await page.waitForTimeout(FAKE_DELAY_MS + 300);
  await expect(form.photo).toHaveCount(0);
  await expect(form.demo.getByText("Failing routes, Goa, India")).toBeVisible();
  await form.submit.click();
  await form.submitted({ label: "Broken Bridge" });
  expect(errors).toEqual([]);
});

test("a photo that fails to load is left out", async ({ page }) => {
  await page.route(/_next\/image/, (route) => route.abort());
  const form = await openDemo(page, KNOWN);
  await form.demo.scrollIntoViewIfNeeded();
  await expect(form.demo.getByText("Goa, India", { exact: true })).toBeVisible();
  await expect(form.photo).toHaveCount(0);
  await form.submit.click();
  await form.submitted({ label: "Goa" });
});

test("the note has room for three lines, and only its height can be changed", async ({ page }) => {
  const { note } = await openDemo(page, KNOWN);
  await expect(note).toHaveCSS("resize", "vertical");
  await expect(note).toHaveCSS("font-size", "16px");
  // Three lines of 24 px, with padding and border.
  await expect(note).toHaveCSS("height", "90px");
});
