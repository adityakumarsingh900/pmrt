import type { Locator, Page } from "@playwright/test";

export function horizontalOverflow(page: Page) {
  // Not the root's `clientWidth`: it can include the space kept for the scrollbar.
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.body.offsetWidth,
  );
}

/** The lightest colour painted behind `text`, read from a screenshot with the text hidden. */
export async function lightestPixelBehind(page: Page, text: Locator) {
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
