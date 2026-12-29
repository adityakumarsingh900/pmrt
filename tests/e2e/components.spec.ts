import { expect, test, type Locator, type Page } from "@playwright/test";
import { contrast, parseColor } from "../unit/contrast";

const PREVIEW_PATH = "/dev/components";

function horizontalOverflow(page: Page) {
  // Not the root's `clientWidth`: it can include the space kept for the scrollbar.
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.body.offsetWidth,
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

test("only an enabled secondary button has a visible border", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const accent = "rgb(10, 85, 143)";
  const none = "rgba(0, 0, 0, 0)";
  const card = page.getByRole("group", { name: "Buttons on a card" });
  const panel = page.getByRole("group", { name: "Buttons on a panel" });
  for (const [button, colour] of [
    [card.getByRole("button", { name: "Secondary", exact: true }), accent],
    [card.getByRole("button", { name: "Secondary, loading" }), accent],
    [card.getByRole("button", { name: "Secondary, disabled" }), none],
    [panel.getByRole("button", { name: "Primary" }), none],
    [panel.getByRole("button", { name: "Disabled", exact: true }), none],
  ] as const) {
    await expect(button).toHaveCSS("border-width", "1px");
    await expect(button).toHaveCSS("border-color", colour);
  }
});

/** Position and size on the page, which scrolling does not change. */
function pageBox(locator: Locator) {
  return locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x + window.scrollX, y: Math.round(y + window.scrollY), width, height };
  });
}

test("a button keeps its size when it becomes disabled", async ({ page }, testInfo) => {
  await page.goto(PREVIEW_PATH);
  const secondary = page
    .getByRole("group", { name: "Buttons on a panel" })
    .getByRole("button", { name: "Secondary", exact: true });
  const enabled = await pageBox(secondary);
  expect(enabled.height).toBe(testInfo.project.name === "mobile" ? 44 : 36);

  await secondary.evaluate((element: HTMLButtonElement) => {
    element.disabled = true;
  });
  await expect(secondary).toHaveCSS("border-color", "rgba(0, 0, 0, 0)");
  expect(await pageBox(secondary)).toEqual(enabled);
});

test("a loading button may grow wider but not taller", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const form = page.getByRole("form", { name: "Submit demo" });
  const save = form.getByRole("button", { name: "Save" });
  await expect(save).toHaveAttribute("aria-busy", "true");
  const loading = await pageBox(save);

  await form.getByRole("button", { name: "Toggle loading" }).click();
  await expect(save).not.toHaveAttribute("aria-busy");
  expect((await pageBox(save)).height).toBe(loading.height);
});

test("only the neutral badge has a visible border, and every tone is the same height", async ({
  page,
}) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("article", { name: "Card demo" });
  for (const [name, colour] of [
    ["Balanced", "rgb(169, 191, 208)"],
    ["Easy", "rgba(0, 0, 0, 0)"],
    ["Packed", "rgba(0, 0, 0, 0)"],
  ]) {
    const badge = demo.getByText(name, { exact: true });
    await expect(badge).toHaveCSS("border-width", "1px");
    await expect(badge).toHaveCSS("border-color", colour);
    expect((await badge.boundingBox())?.height).toBe(22);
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

test("a photo card shows its photo, and is the same size without one", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const withPhoto = page.getByRole("group", { name: "Card with a photo" });
  const withoutPhoto = page.getByRole("group", { name: "Card without a photo" });

  const image = withPhoto.getByRole("img");
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);

  await expect(withoutPhoto.getByRole("img")).toHaveCount(0);
  // The photo and the white card, not only the elements around them, fill the same space.
  const photoSize = await pageBox(image);
  const whiteCard = withoutPhoto.locator(".bg-card");
  const whiteSize = await pageBox(whiteCard);
  expect(photoSize.width).toBe(172);
  expect(photoSize.height).toBe(215);
  expect(whiteSize.width).toBe(photoSize.width);
  expect(whiteSize.height).toBe(photoSize.height);
});

test("a long name stays inside its photo card", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Card with a long name" });
  const card = await pageBox(demo.getByRole("img"));
  const title = demo.getByText(/^Llanfair/);
  const subtitle = demo.getByText(/^Isle of Anglesey/);

  // Two lines of the name, and one of the subtitle.
  await expect(title).toHaveCSS("height", "48px");
  await expect(subtitle).toHaveCSS("height", "20px");
  for (const text of [title, subtitle]) {
    const box = await pageBox(text);
    expect(box.x).toBeGreaterThanOrEqual(card.x);
    expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
    expect(box.y).toBeGreaterThanOrEqual(card.y);
    expect(box.y + box.height).toBeLessThanOrEqual(card.y + card.height);
  }
  // The long word wraps instead of being cut off at the side.
  expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
});

test("a button over a photo card shows its whole focus ring", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const demo = page.getByRole("group", { name: "Card with a button over it" });
  const button = demo.getByRole("button", { name: "Choose Hampi" });

  await button.focus();
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS("outline-style", "solid");
  await expect(button).toHaveCSS("box-shadow", "rgb(11, 33, 52) 0px 0px 0px 2px");

  const overflows = await button.evaluate((element) => {
    const found: string[] = [];
    let parent = element.parentElement;
    while (parent) {
      found.push(getComputedStyle(parent).overflow);
      if (parent.role === "group") break;
      parent = parent.parentElement;
    }
    return found;
  });
  // The card's outer element and the demo around it.
  expect(overflows).toEqual(["visible", "visible"]);
});

test("a panel can be a region, and a card an article", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const panel = page.getByRole("region", { name: "Panel demo" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("article", { name: "Card demo" })).toBeVisible();
});

/** Opens a pop-up demo from the keyboard. */
async function openDialog(page: Page, groupName: string) {
  const group = page.getByRole("group", { name: groupName });
  const opener = group.getByRole("button");
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return { group, opener, dialog };
}

test("Escape, the close button and Cancel each close a pop-up once and return focus", async ({
  page,
}) => {
  await page.goto(PREVIEW_PATH);
  const closers = [
    () => page.keyboard.press("Escape"),
    () => page.getByRole("dialog").getByRole("button", { name: "Close" }).press("Enter"),
    () => page.getByRole("dialog").getByRole("button", { name: "Cancel" }).press("Enter"),
    () => page.keyboard.press("Escape"),
  ];
  for (const [index, close] of closers.entries()) {
    const { group, opener, dialog } = await openDialog(page, "Confirmation demo");
    await close();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    // The `close` event comes in a later task, so give a second call time to arrive.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    await expect(group.getByText(/^Closes:/)).toHaveText(`Closes: ${index + 1}`);
  }
});

test("a pop-up removed while open returns focus", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { opener, dialog } = await openDialog(page, "Removed demo");
  await dialog.getByRole("button", { name: "Remove this pop-up" }).press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("a click outside leaves a pop-up open", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { group, dialog } = await openDialog(page, "Confirmation demo");
  await page.mouse.click(5, 5);
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await expect(dialog).toBeVisible();
  await expect(group.getByText("Closes: 0")).toBeAttached();
});

test("Tab stays off the page behind a pop-up", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  await openDialog(page, "Confirmation demo");
  const visited = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    visited.add(
      await page.evaluate(() => {
        const active = document.activeElement;
        // Between rounds, focus leaves the page for the browser's own controls.
        if (!active || active === document.body) return "browser";
        const name = active.ariaLabel ?? active.textContent;
        return active.closest("dialog") ? `${name}` : `behind: ${name}`;
      }),
    );
  }
  visited.delete("browser");
  expect([...visited].sort()).toEqual(["Cancel", "Close", "Delete"]);
});

test("a pop-up focuses its marked field and starts fresh each time", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { dialog } = await openDialog(page, "Form demo");
  const field = dialog.getByRole("textbox", { name: "Place" });
  await expect(field).toBeFocused();
  await page.keyboard.type("Lisbon");
  await expect(field).toHaveValue("Lisbon");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await openDialog(page, "Form demo");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
});

test("a pop-up can be reopened before the close event of the last Escape", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { group, dialog } = await openDialog(page, "Form demo");
  const field = dialog.getByRole("textbox", { name: "Place" });
  await page.keyboard.type("Lisbon");
  await expect(field).toHaveValue("Lisbon");

  // Hold the event back, so that the next key press always comes first.
  await page.evaluate(() => {
    window.addEventListener(
      "close",
      (event) => {
        event.stopImmediatePropagation();
        document.documentElement.dataset.closeHeld = "true";
      },
      { capture: true, once: true },
    );
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).toHaveAttribute("data-close-held", "true");
  await expect(dialog).toBeHidden();
  await openDialog(page, "Form demo");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");

  // The late event must not close the pop-up again.
  await dialog.evaluate((element) => {
    element.dispatchEvent(new Event("close"));
  });
  await expect(dialog).toBeVisible();
  await expect(group.getByText("Closes: 1")).toBeAttached();
});

test("two quick Escapes close a pop-up once", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { group, opener, dialog } = await openDialog(page, "Confirmation demo");
  await Promise.all([page.keyboard.press("Escape"), page.keyboard.press("Escape")]);
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await expect(group.getByText("Closes: 1")).toBeVisible();
});

test("a pop-up closes once when the browser does not let the page stop it", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  // Chromium lets a page stop only one Escape until the user does something else. Use that up,
  // so that the second Escape is one the page cannot stop.
  await page.evaluate(() => {
    let presses = 0;
    window.addEventListener(
      "cancel",
      (event) => {
        presses += 1;
        document.documentElement.dataset.cancel = `${presses} ${event.cancelable}`;
        if (presses > 1) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      { capture: true },
    );
  });
  const { group, opener, dialog } = await openDialog(page, "Confirmation demo");
  // Nothing between these two: Playwright's own scripts count as the user doing something.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-cancel", "2 false");
  await expect(opener).toBeFocused();
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await expect(group.getByText("Closes: 1")).toBeVisible();
});

test("a pop-up closed without a cancel event still tells its parent once", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { group, opener, dialog } = await openDialog(page, "Confirmation demo");
  await dialog.evaluate((element: HTMLDialogElement) => element.close());
  await expect(group.getByText("Closes: 1")).toBeVisible();
  await expect(opener).toBeFocused();
  await openDialog(page, "Confirmation demo");
});

test("a cancel event from inside a pop-up leaves it open", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { group, dialog } = await openDialog(page, "Form demo");
  // What a file input sends when its file picker is dismissed.
  await dialog.getByRole("textbox", { name: "Place" }).evaluate((element) => {
    element.dispatchEvent(new Event("cancel", { bubbles: true }));
  });
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await expect(dialog).toBeVisible();
  await expect(group.getByText("Closes: 0")).toBeAttached();
});

test("a pop-up is named by its title", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { dialog } = await openDialog(page, "Confirmation demo");
  await expect(dialog).toHaveAccessibleName("Delete this stop?");
});

test("only the content of a long pop-up scrolls", async ({ page }) => {
  await page.goto(PREVIEW_PATH);
  const { dialog } = await openDialog(page, "Long content demo");
  const title = dialog.getByRole("heading");
  const done = dialog.getByRole("button", { name: "Done" });
  const lastLine = dialog.getByText("Line 40 of 40");

  await expect(title).toBeInViewport({ ratio: 1 });
  await expect(done).toBeInViewport({ ratio: 1 });
  await expect(lastLine).not.toBeInViewport();

  const pageScroll = await page.evaluate(() => window.scrollY);
  await dialog.getByText("Line 1 of 40").hover();
  await page.mouse.wheel(0, 5000);
  await expect(lastLine).toBeInViewport({ ratio: 1 });
  await expect(title).toBeInViewport({ ratio: 1 });
  await expect(done).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.scrollY)).toBe(pageScroll);
});

test("every button in an open pop-up is at least 44 px on a touch screen", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Buttons are smaller with a mouse.");
  await page.goto(PREVIEW_PATH);
  for (const demo of ["Confirmation demo", "Form demo", "Long content demo", "Removed demo"]) {
    const { dialog } = await openDialog(page, demo);
    const buttons = await dialog.getByRole("button").all();
    expect(buttons.length).toBeGreaterThan(1);
    for (const button of buttons) {
      const name = await button.evaluate((element) => element.ariaLabel ?? element.textContent);
      const box = await button.boundingBox();
      expect(box?.width, `width of "${name}"`).toBeGreaterThanOrEqual(44);
      expect(box?.height, `height of "${name}"`).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
});
