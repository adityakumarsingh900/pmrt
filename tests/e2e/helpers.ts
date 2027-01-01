import { expect, type Locator, type Page } from "@playwright/test";
import { MAX_DAYS, type Stop, type TripDoc } from "../../src/core/trip";
import { FAKE_PLACES } from "../../src/providers/fake-places";
import { TRIP_KEY } from "../../src/store/trip-storage";

/** Call before opening a page. The list grows as errors happen. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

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

export const TODAY = "2026-12-29T12:00:00Z";

export async function openHome(page: Page, now = TODAY) {
  await page.clock.setFixedTime(new Date(now));
  await page.goto("/");
  const form = page.getByRole("form", { name: "New trip" });
  // Empty until the page's code runs, and clicks and typing before that can get lost.
  await expect(form.getByLabel(/^Start date/)).not.toHaveValue("");
  return {
    form,
    search: form.getByRole("combobox", { name: "Where are you going?" }),
    date: form.getByLabel(/^Start date/),
    days: form.getByRole("textbox", { name: "Number of days" }),
    submit: form.getByRole("button", { name: "Start planning" }),
    card: (name: string) => page.getByRole("button", { name, exact: true }),
  };
}

export function savedTrip(page: Page): Promise<TripDoc> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), TRIP_KEY);
}

export const SAVED_TRIP: TripDoc = {
  version: 1,
  title: "Goa and Hampi",
  destination: { placeId: "fake-goa", label: "Goa" },
  startDate: "2027-01-16",
  days: ["d1", "d2", "d3", "d4", "d5"].map((id) => ({ id, stops: [] })),
  commutes: {},
  checklist: [],
  notes: "Bring sunscreen",
};

/** A stop for one of the fake places. The place's id is also the stop's id. */
function placeStop(placeId: string): Stop {
  const place = FAKE_PLACES.find((candidate) => candidate.placeId === placeId);
  if (!place) throw new Error(`Unknown place: ${placeId}`);
  const { label, isLodging } = place;
  return { id: placeId, placeId, label, ...(isLodging && { isLodging }) };
}

export const PLANNED_TRIP: TripDoc = {
  ...SAVED_TRIP,
  days: [
    {
      id: "d1",
      stops: ["fake-goa-airport", "fake-baga-beach", "fake-fort-aguada", "fake-sea-view-hotel"].map(
        placeStop,
      ),
    },
    { id: "d2", stops: ["fake-old-goa-church", "fake-spice-farm"].map(placeStop) },
    { id: "d3", stops: ["fake-palolem-beach", "fake-palm-hostel"].map(placeStop) },
    { id: "d4", stops: [] },
    {
      id: "d5",
      stops: [
        placeStop("fake-stone-temple"),
        { id: "garden-table", label: "Garden table", note: "Dinner at Maria's" },
      ],
    },
  ],
};

/** The longest trip the app allows, with 10 places a day. Some are custom cards, and some cannot be found. */
export function longTrip(): TripDoc {
  const kinds: Omit<Stop, "id">[] = [
    ...FAKE_PLACES.slice(0, 18).map(({ placeId, label, isLodging }) => ({ placeId, label, isLodging })),
    { placeId: "fake-lost-lagoon", label: "Lost Lagoon" },
    { label: "Garden table", note: "Dinner at Maria's" },
  ];
  return {
    ...SAVED_TRIP,
    days: Array.from({ length: MAX_DAYS }, (_, day) => ({
      id: `d${day + 1}`,
      stops: Array.from({ length: 10 }, (_, index) => ({
        // Moves along by 3 each day, so the days differ.
        ...kinds[(day * 3 + index) % kinds.length],
        id: `d${day + 1}-s${index + 1}`,
      })),
    })),
  };
}

/** The place cards in order, without the connectors beside them. */
export function placeCards(within: Page | Locator): Locator {
  return within.getByRole("listitem").locator(".w-stop-card");
}

/** The days on the planner, in order. */
export async function expectDays(page: Page, names: string[]) {
  const headings = page.getByRole("heading", { level: 2 });
  await expect(headings).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(headings.nth(index)).toHaveAccessibleName(name);
  }
}

/** Only for the first page load, so a later one keeps what the app saved. */
export async function store(page: Page, text: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "yes");
      localStorage.setItem(key, value);
    },
    [TRIP_KEY, text],
  );
}

/** The middle of an element that is in view. */
export async function centreOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Drags a card with the mouse so that the pointer ends at `to`. Both must be in view.
 * With `release: false` the mouse stays down, and the test ends the drag itself.
 */
export async function dragCard(
  page: Page,
  card: Locator,
  to: { x: number; y: number },
  { release = true } = {},
) {
  const from = await centreOf(card);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // In steps, as by hand. The first ones start the drag.
  await page.mouse.move(to.x, to.y, { steps: 12 });
  if (!release) return;
  await page.mouse.up();
  // dnd-kit blocks clicks for 50 ms after a drop. With `page.clock` paused, the test must also move the clock on.
  await page.waitForTimeout(100);
}
