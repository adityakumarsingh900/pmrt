import { expect, test, type Locator, type Page } from "@playwright/test";
import { contrast, parseColor } from "../unit/contrast";

const PREVIEW_PATH = "/dev/components";

function horizontalOverflow(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** The lightest colour painted behind `text`, read from a screenshot with the text hidden. */
async function lightestPixelBehind(page: Page, text: Locator) {
  await text.evaluate((element) => {
    element.style.color = "transparent";
  });
  const png = (await text.screenshot()).toString("base64");
  const [r, g, b] = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas context");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let lightest = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) {
      const pixel = [pixels[i], pixels[i + 1], pixels[i + 2]];
      if (pixel[0] + pixel[1] + pixel[2] > lightest[0] + lightest[1] + lightest[2]) {
        lightest = pixel;
      }
    }
    return lightest;
  }, png);
  return { r, g, b, alpha: 1 };
}

test("preview page loads without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto(PREVIEW_PATH);

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Components");
  await expect(page.getByRole("heading", { level: 1, name: "Components" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("preview page does not scroll sideways", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  expect(await horizontalOverflow(page)).toBe(0);

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await horizontalOverflow(page)).toBe(0);
});

test("body text uses Albert Sans", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  await expect(page.locator("body")).toHaveCSS("font-family", /^"?Albert Sans/);
});

test("buttons work by keyboard, and a disabled button is skipped", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Click counter" });
  const count = demo.getByRole("button", { name: "Count", exact: true });

  await page.getByRole("group", { name: "Long label" }).getByRole("button").focus();
  await page.keyboard.press("Tab");
  await expect(count).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(demo.getByText("Clicks: 1")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(demo.getByText("Clicks: 2")).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(demo.getByRole("button", { name: "Count, loading" })).toBeFocused();
});

test("a loading button takes focus and ignores clicks", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Click counter" });
  const loading = demo.getByRole("button", { name: "Count, loading" });

  await loading.focus();
  await expect(loading).toBeFocused();
  await expect(loading).toHaveAttribute("aria-disabled", "true");
  await expect(loading).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  // Playwright waits for `aria-disabled` to clear unless the click is forced.
  await loading.click({ force: true });

  // The next click is the first one counted.
  await demo.getByRole("button", { name: "Count", exact: true }).click();
  await expect(demo.getByText("Clicks: 1")).toBeVisible();
});

test("a loading button does not submit its form", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const form = page.getByRole("form", { name: "Submit demo" });
  const save = form.getByRole("button", { name: "Save" });
  const field = form.getByRole("textbox");

  await save.click({ force: true });
  await field.press("Enter");

  // Once loading ends, the same Enter submits, and it is the first submit counted.
  await form.getByRole("button", { name: "Toggle loading" }).click();
  await expect(save).not.toHaveAttribute("aria-disabled");
  await field.press("Enter");
  await expect(form.getByText("Submits: 1")).toBeVisible();
});

test("every button has an accessible name", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const buttons = await page.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) await expect(button).toHaveAccessibleName(/\S/);
});

test("every button is at least 44 px on a touch screen", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Buttons are smaller with a mouse.");
  await page.goto(PREVIEW_PATH);
  const buttons = await page.getByRole("button").all();
  expect(buttons.length).toBeGreaterThan(0);
  for (const button of buttons) {
    const name = await button.evaluate((element) => element.ariaLabel ?? element.textContent);
    const box = await button.boundingBox();
    expect(box?.width, `width of "${name}"`).toBeGreaterThanOrEqual(44);
    expect(box?.height, `height of "${name}"`).toBeGreaterThanOrEqual(44);
  }
});

for (const surface of ["the backdrop", "a panel"]) {
  test(`a focused button on ${surface} has a two-tone ring`, async ({ page }) => {
    await page.goto(PREVIEW_PATH);
    const group = page.getByRole("group", { name: `Buttons on ${surface}` });
    for (const button of [
      group.getByRole("button", { name: "Primary" }),
      group.getByRole("button", { name: surface === "a panel" ? "Close" : "Undo", exact: true }),
    ]) {
      await button.focus();
      await expect(button).toHaveCSS("outline-style", "solid");
      await expect(button).toHaveCSS("outline-width", "2px");
      await expect(button).toHaveCSS("outline-color", "rgb(255, 255, 255)");
      await expect(button).toHaveCSS("box-shadow", "rgb(11, 33, 52) 0px 0px 0px 2px");
    }
  });
}

test("clicking a label focuses its field, and typing works", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const group = page.getByRole("group", { name: "Text fields on a panel" });
  const field = group.getByRole("textbox", { name: "Plain" });

  await group.getByText("Plain", { exact: true }).click();
  await expect(field).toBeFocused();
  await page.keyboard.type("Lisbon");
  await expect(field).toHaveValue("Lisbon");
});

test("a field is described by its hint and error, and marked invalid only with an error", async ({
  page,
}) => {
  await page.goto(PREVIEW_PATH);
  const group = page.getByRole("group", { name: "Text fields on a panel" });

  const invalid = group.getByRole("textbox", { name: "With error" });
  await expect(invalid).toHaveAttribute("aria-invalid", "true");
  await expect(invalid).toHaveAccessibleDescription(
    "A city, region or country. Choose a destination.",
  );

  const hinted = group.getByRole("textbox", { name: "With hint" });
  await expect(hinted).not.toHaveAttribute("aria-invalid");
  await expect(hinted).toHaveAccessibleDescription("You can change this later.");
});

test("every field is at least 44 px high with 16 px text", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const fields = await page.locator("input").all();
  expect(fields.length).toBeGreaterThan(0);
  for (const field of fields) {
    await expect(field).toHaveCSS("font-size", "16px");
    expect((await field.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

for (const { photo, lines } of [
  { photo: "White photo, one line", lines: 1 },
  { photo: "White photo, three lines", lines: 3 },
]) {
  test(`overlay text is at least 4.5:1: ${photo}`, async ({ page }) => {
    await page.goto(PREVIEW_PATH);
    const text = page.getByRole("group", { name: photo }).getByRole("paragraph");
    await expect(text).toHaveCSS("height", `${lines * 20}px`);
    const colour = await text.evaluate((element) => getComputedStyle(element).color);

    const behind = await lightestPixelBehind(page, text);
    expect(contrast(parseColor(colour), behind)).toBeGreaterThanOrEqual(4.5);
  });
}

test("a panel can be a region, and a card an article", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const panel = page.getByRole("region", { name: "Panel demo" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("article", { name: "Card demo" })).toBeVisible();
});
