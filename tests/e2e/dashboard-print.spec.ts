import { expect, test, type Page } from "@playwright/test";
import { PHOTOS } from "../../src/content/photos";
import { createDefaultChecklist } from "../../src/core/checklist";
import type { TripDoc } from "../../src/core/trip";
import { FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import { SLOW_PLACE_ID } from "../../src/providers/fake-places";
import { PRINT_WAIT_MS } from "../../src/store/wait-for-print";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
  PLANNED_TRIP,
  store,
  TODAY,
  WEEKDAY_OR_MONTH,
} from "./helpers";

/** The width between the margins of an A4 page. */
const A4_WIDTH = 703;
const LETTER_WIDTH = 725;
/** The height between the margins of a US Letter page, which is shorter than A4. */
const LETTER_HEIGHT = 965;
const INK = "rgb(11, 33, 52)";
const WHITE = "rgb(255, 255, 255)";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const needsALook = (page: Page) => section(page, "Needs a look");
const days = (page: Page) => section(page, "Day by day").getByRole("region");
const stayCards = (page: Page) =>
  section(page, "Stays").getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
const navigation = (page: Page) => page.getByRole("navigation", { name: "View" });
const saveStatus = (page: Page) => page.getByText("Saved on this device", { exact: true });

const checklist = (page: Page) => section(page, "Packing checklist");
const notes = (page: Page) => section(page, "Trip notes");
const notesCopy = (page: Page) => notes(page).getByRole("paragraph");
const credits = (page: Page) =>
  page.locator("footer").filter({ has: page.getByText("Photos from Wikimedia Commons, cropped", { exact: true }) });

/** With the default checklist, whose ids are "item-1" to "item-12". */
function defaultChecklist() {
  let count = 0;
  return createDefaultChecklist(() => `item-${++count}`);
}

/** With Hampi, Goa and Hampi again on day 4. The other places have sample pictures, which need no credit. */
function tripWithPhotos(): TripDoc {
  const stops = ["hampi", "goa", "hampi"].map((name, index) => ({
    id: `photo-${index}`,
    placeId: `fake-${name}`,
    label: `Visit ${name}`,
  }));
  return {
    ...PLANNED_TRIP,
    days: PLANNED_TRIP.days.map((day) => (day.id === "d4" ? { ...day, stops } : day)),
    checklist: defaultChecklist(),
  };
}

async function openDashboard(
  page: Page,
  trip: TripDoc = { ...PLANNED_TRIP, checklist: defaultChecklist() },
) {
  await store(page, JSON.stringify(trip));
  await page.goto("/dashboard");
  // The last section to appear, once every travel time has loaded.
  await expect(needsALook(page)).toBeVisible({ timeout: 15_000 });
}

async function showPaper(page: Page, width = A4_WIDTH, height = 1000) {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ media: "print" });
}

/** What the page's own background and edges look like. */
const pageLook = (page: Page) =>
  page.evaluate(() => {
    const { backgroundColor, overflowY } = getComputedStyle(document.documentElement);
    return { backgroundColor, overflowY, backdrop: getComputedStyle(document.body, "::before").display };
  });

test("paper shows the trip's name, destination and dates, at the top left", async ({ page }) => {
  await openDashboard(page);
  await showPaper(page);
  const name = page.getByRole("heading", { level: 1, name: "Goa and Hampi", exact: true });
  await expect(name).toBeVisible();
  await expect(name).toHaveCSS("color", INK);
  expect(await name.boundingBox()).toMatchObject({ x: 0, y: 0, height: 30 });
  const details = page.getByRole("banner").getByText(/^Goa, /);
  await expect(details).toBeVisible();
  await expect(details).toContainText("16");
  await expect(details).toContainText("20 January");
  await expect(details).toContainText("5 days");
  expect(await pageLook(page)).toEqual({
    backgroundColor: WHITE,
    overflowY: "visible",
    backdrop: "none",
  });
});

test("paper has no app controls", async ({ page }) => {
  await openDashboard(page);
  await expect(page.locator("button:visible")).not.toHaveCount(0);
  await showPaper(page);
  await expect(navigation(page)).toBeHidden();
  await expect(saveStatus(page)).toBeHidden();
  await expect(needsALook(page)).toBeHidden();
  await expect(page.locator("button:visible")).toHaveCount(0);
  await expect(page.getByText("Photos from Wikimedia Commons, cropped:")).toBeHidden();
});

test("an open pop-up is not on paper, and does not cut the page off", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Reset list", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await showPaper(page);
  await expect(dialog).toBeHidden();
  expect(await pageLook(page)).toMatchObject({ overflowY: "visible" });
  await expect(page.locator("main")).toBeVisible();
});

test("paper has no focus ring and no shadows", async ({ page }) => {
  await openDashboard(page);
  const firstItem = page.getByRole("checkbox").first();
  await page.getByRole("button", { name: "Reset list", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(firstItem).toBeFocused();
  await expect(firstItem).toHaveCSS("outline-style", "solid");
  await showPaper(page);
  await expect(firstItem).toHaveCSS("outline-style", "none");
  const shadows = await page
    .locator("body *")
    .evaluateAll((all) => all.filter((element) => getComputedStyle(element).boxShadow !== "none").length);
  expect(shadows).toBe(0);
});

test("back on screen, the page looks as before", async ({ page }) => {
  await openDashboard(page);
  const before = await pageLook(page);
  await showPaper(page);
  await page.emulateMedia({ media: "screen" });
  await expect(navigation(page)).toBeVisible();
  await expect(saveStatus(page)).toBeVisible();
  await expect(needsALook(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", WHITE);
  expect(await pageLook(page)).toEqual(before);
});

for (const width of [A4_WIDTH, LETTER_WIDTH]) {
  test.describe(`at ${width} px`, () => {
    test("no day is split when it fits on a page", async ({ page }) => {
      await openDashboard(page);
      await showPaper(page, width);
      await expect(days(page)).toHaveCount(5);
      const looks = await days(page).evaluateAll((all) =>
        all.map((day) => ({
          breakInside: getComputedStyle(day).breakInside,
          height: day.getBoundingClientRect().height,
        })),
      );
      for (const { breakInside, height } of looks) {
        expect(breakInside).toBe("avoid");
        expect(height).toBeLessThanOrEqual(LETTER_HEIGHT);
      }
    });

    test("paper shows the totals, the stays, and every stop with its note", async ({ page }) => {
      await openDashboard(page);
      await showPaper(page, width);
      const totals = section(page, "Trip totals");
      const tops = await totals
        .locator("dl > div")
        .evaluateAll((all) => all.map((total) => total.getBoundingClientRect().top));
      expect(tops).toHaveLength(4);
      expect(new Set(tops).size).toBe(1);

      await expect(stayCards(page)).toHaveCount(2);
      await expect(stayCards(page).first()).toContainText("Calangute, Goa, India");
      const [first, second] = await Promise.all([0, 1].map((index) => stayCards(page).nth(index).boundingBox()));
      expect(second?.y).toBe(first?.y);

      for (const [index, { stops }] of PLANNED_TRIP.days.entries()) {
        for (const { label, note } of stops) {
          const chip = days(page).nth(index).getByRole("listitem").filter({ hasText: label });
          await expect(chip.getByText(label, { exact: true })).toBeVisible();
          if (note) await expect(chip.getByText(note, { exact: true })).toBeVisible();
        }
      }
    });

    test("nothing is wider than the page", async ({ page }) => {
      const long = "Riverside".repeat(12);
      const trip = longTrip();
      const [first, second, ...rest] = trip.days[0].stops;
      await openDashboard(page, {
        ...trip,
        days: [
          { ...trip.days[0], stops: [first, { ...second, label: long, note: long }, ...rest] },
          ...trip.days.slice(1),
        ],
        commutes: { [`${first.id}:${second.id}`]: { mode: "DRIVE", customLabel: long } },
      });
      await showPaper(page, width);
      expect(await horizontalOverflow(page)).toBe(0);
      const parts = section(page, "Trip totals")
        .or(days(page))
        .or(days(page).getByRole("listitem"))
        .or(days(page).getByRole("listitem").locator("> div"))
        .or(stayCards(page));
      const edges = await parts.evaluateAll((all) =>
        all.map((part) => part.getBoundingClientRect()).map(({ left, right }) => ({ left, right })),
      );
      expect(edges.length).toBeGreaterThan(300);
      expect(edges.filter(({ left, right }) => left < 0 || right > width - 1)).toEqual([]);
      // Two stops fit on a line, so a day with 10 stops leaves room for another one on its page.
      const lastDay = await days(page).last().boundingBox();
      expect(lastDay?.height).toBeLessThanOrEqual(LETTER_HEIGHT / 2);
      // A leg's text must not run under the stop beside it.
      const cutOff = await days(page)
        .getByRole("listitem")
        .locator("> div")
        .evaluateAll((all) =>
          all.filter((part) => part.scrollWidth > part.clientWidth).map((part) => part.textContent),
        );
      expect(cutOff).toEqual([]);
    });
  });
}

for (const { paper, width, height, beside } of [
  { paper: "portrait", width: LETTER_WIDTH, height: LETTER_HEIGHT, beside: false },
  { paper: "landscape", width: LETTER_HEIGHT, height: LETTER_WIDTH, beside: true },
]) {
  test(`tonight's stay is ${beside ? "beside the stops" : "below the date"} on ${paper} paper`, async ({ page }) => {
    await openDashboard(page);
    await showPaper(page, width, height);
    const day = days(page).first();
    const stops = await day.getByRole("list").boundingBox();
    const stay = await day.getByText("Staying at").boundingBox();
    if (!stops || !stay) throw new Error("Not visible");
    expect(stay.x > stops.x).toBe(beside);
  });
}

test("text that has a coloured background on screen is dark on paper", async ({ page }) => {
  await openDashboard(page);
  await showPaper(page);
  const nights = section(page, "Stays").getByRole("list", { name: "Nights", exact: true });
  const stay = nights.getByText("Palm Hostel", { exact: true });
  await expect(stay).toBeVisible();
  await expect(stay).toHaveCSS("color", INK);
  const blocks = nights.getByRole("listitem").locator("> div:first-of-type");
  await expect(blocks).toHaveCount(3);
  for (const [index, border] of ["solid", "dashed", "solid"].entries()) {
    await expect(blocks.nth(index)).toHaveCSS("border-top-style", border);
    await expect(blocks.nth(index)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  for (const pace of ["Packed", "Balanced"]) {
    const badge = days(page).getByText(pace, { exact: true }).first();
    await expect(badge).toHaveCSS("color", INK);
    await expect(badge).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  await expect(section(page, "Trip totals").getByRole("definition").first()).toHaveCSS("color", INK);
});

test("without a start date, paper shows day numbers and no weekday or month", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, startDate: undefined });
  await showPaper(page);
  for (const name of ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"]) {
    await expect(days(page).getByRole("heading", { name, exact: true })).toBeVisible();
  }
  expect(await page.locator("body").innerText()).not.toMatch(WEEKDAY_OR_MONTH);
});

test("a route that is still loading prints as having no time yet", async ({ page }) => {
  const [day1, ...rest] = PLANNED_TRIP.days;
  const slow = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" };
  await store(
    page,
    JSON.stringify({ ...PLANNED_TRIP, days: [{ ...day1, stops: [day1.stops[0], slow] }, ...rest] }),
  );
  await page.goto("/dashboard");
  const leg = days(page).first().getByRole("listitem").filter({ hasText: "Slow Lighthouse" });
  const noTime = leg.getByText("No time yet", { exact: true });
  await expect(leg.getByText("calculating", { exact: true })).toBeVisible();
  await expect(noTime).toBeHidden();
  await showPaper(page);
  await expect(noTime).toBeVisible();
  await expect(leg.locator(".animate-spin")).toBeHidden();
});

test("the checklist shows ticked and unticked items, in three columns without empty categories", async ({
  page,
}) => {
  const items = defaultChecklist()
    .filter(({ category }) => category !== "Finance")
    .map((item) => ({ ...item, done: item.id === "item-1" }));
  await openDashboard(page, { ...PLANNED_TRIP, checklist: items });
  await showPaper(page);
  const ticked = checklist(page).getByRole("checkbox", { name: "ID or passport", exact: true });
  const unticked = checklist(page).getByRole("checkbox", { name: "Tickets and bookings", exact: true });
  await expect(ticked).toBeVisible();
  await expect(ticked).toBeChecked();
  await expect(ticked).toHaveCSS("print-color-adjust", "exact");
  await expect(unticked).toBeVisible();
  await expect(unticked).not.toBeChecked();
  await expect(checklist(page).getByText("10% packed", { exact: true })).toBeVisible();

  const categories = checklist(page).getByRole("group");
  await expect(categories).toHaveCount(5);
  await expect(checklist(page).getByText("Finance", { exact: true })).toBeHidden();
  const boxes = await categories.evaluateAll((all) =>
    all.map((category) => ({
      top: category.getBoundingClientRect().top,
      breakInside: getComputedStyle(category).breakInside,
    })),
  );
  expect(boxes.filter(({ top }) => top === boxes[0].top)).toHaveLength(3);
  expect(boxes.every(({ breakInside }) => breakInside === "avoid")).toBe(true);
});

test("an empty checklist is not on paper", async ({ page }) => {
  await openDashboard(page, { ...PLANNED_TRIP, checklist: [] });
  await expect(checklist(page)).toBeVisible();
  await showPaper(page);
  await expect(checklist(page)).toBeHidden();
  await expect(notes(page)).toBeVisible();
});

test("an open field for a new item is not on paper", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Add item to Documents", exact: true }).click();
  const field = page.getByRole("textbox", { name: "New item", exact: true });
  await expect(field).toBeVisible();
  await showPaper(page);
  await expect(field).toBeHidden();
  await expect(checklist(page).getByText("New item", { exact: true })).toBeHidden();
});

test("long notes are on paper in full, below the checklist and above the credits", async ({ page }) => {
  const lines = Array.from({ length: 200 }, (_, index) => `Line ${index + 1}`);
  const text = [...lines, "", "Sunscreen".repeat(30), "The end"].join("\n");
  await openDashboard(page, { ...tripWithPhotos(), notes: text });
  await showPaper(page);
  await expect(notes(page).getByRole("textbox")).toBeHidden();
  await expect(notesCopy(page)).toBeVisible();
  expect(await notesCopy(page).innerText()).toBe(text);

  const size = await notesCopy(page).evaluate((copy) => {
    const range = document.createRange();
    range.selectNodeContents(copy);
    const { height, bottom } = copy.getBoundingClientRect();
    return {
      height,
      lineHeight: parseFloat(getComputedStyle(copy).lineHeight),
      below: range.getBoundingClientRect().bottom - bottom,
      sideways: copy.scrollWidth - copy.clientWidth,
    };
  });
  expect(size.height).toBeGreaterThanOrEqual(203 * size.lineHeight);
  expect(size.below).toBeLessThanOrEqual(0);
  expect(size.sideways).toBe(0);

  const [list, copy, credit] = await Promise.all(
    [checklist(page), notes(page), credits(page)].map((part) => part.boundingBox()),
  );
  if (!list || !copy || !credit) throw new Error("Not visible");
  expect(copy.y).toBeGreaterThanOrEqual(list.y + list.height);
  expect(copy.width).toBe(A4_WIDTH - 1);
  expect(credit.y).toBeGreaterThanOrEqual(copy.y + copy.height);
});

for (const [name, text] of [
  ["empty notes", ""],
  ["notes with only spaces", "  \n "],
]) {
  test(`${name} are not on paper`, async ({ page }) => {
    await openDashboard(page, { ...PLANNED_TRIP, notes: text });
    const heading = page.getByRole("heading", { name: "Trip notes", exact: true });
    await expect(heading).toBeVisible();
    await showPaper(page);
    await expect(heading).toBeHidden();
  });
}

test("the credits name only the trip's photos, with their addresses", async ({ page }) => {
  await openDashboard(page, tripWithPhotos());
  await showPaper(page);
  const used = [PHOTOS.goa, PHOTOS.hampi];
  await expect(credits(page)).toBeVisible();
  await expect(credits(page).getByRole("listitem")).toHaveCount(used.length);
  for (const [index, photo] of used.entries()) {
    const credit = credits(page).getByRole("listitem").nth(index);
    for (const part of [photo.title, photo.author, photo.licence, photo.sourceUrl, photo.licenceUrl]) {
      await expect(credit).toContainText(part);
    }
  }
  expect(await page.locator("body").innerText()).not.toContain(PHOTOS.homeBanner.title);
});

test("a trip without credited photos has no credits on paper", async ({ page }) => {
  await openDashboard(page);
  await showPaper(page);
  await expect(credits(page)).toHaveCount(0);
});

test("on screen, the notes copy and the print credits are hidden", async ({ page }) => {
  await openDashboard(page, tripWithPhotos());
  await expect(notes(page).getByRole("textbox")).toBeVisible();
  await expect(notes(page).locator("p")).toBeHidden();
  await expect(credits(page)).toBeHidden();
});

type Print = { photos: number; notLoaded: number; text: string };

const printButton = (page: Page) => page.getByRole("button", { name: "Print / PDF", exact: true });
const view = (page: Page, name: string) => navigation(page).getByRole("link", { name });

/** Call before opening a page. In place of the print dialog, the page keeps what it looked like. */
async function recordPrints(page: Page) {
  await page.addInitScript(() => {
    const prints: Print[] = [];
    Object.assign(window, { prints });
    window.print = () => {
      const photos = [...document.querySelectorAll<HTMLImageElement>("main img")].filter((photo) =>
        photo.checkVisibility(),
      );
      prints.push({
        photos: photos.length,
        notLoaded: photos.filter((photo) => !photo.complete || photo.naturalWidth === 0).length,
        text: document.body.innerText,
      });
    };
  });
}

const prints = (page: Page) =>
  page.evaluate(() => (window as unknown as { prints: Print[] }).prints);

const photosNotLoaded = (page: Page) =>
  page
    .locator("main img:visible")
    .evaluateAll((all: HTMLImageElement[]) => all.filter((photo) => !photo.complete).length);

/** From here on, time moves only when the test moves it. */
async function stopTime(page: Page) {
  await page.clock.pauseAt(new Date(Date.parse(TODAY) + 60_000));
}

test("one click prints once, with the photos that were never on screen", async ({ page }) => {
  await recordPrints(page);
  await openDashboard(page, longTrip());
  expect(await photosNotLoaded(page)).toBeGreaterThan(0);
  await printButton(page).click();
  await expect.poll(async () => (await prints(page)).length).toBe(1);
  const [print] = await prints(page);
  expect(print.photos).toBeGreaterThan(200);
  expect(print.notLoaded).toBe(0);
  await expect(printButton(page)).toBeEnabled();
  expect(await prints(page)).toHaveLength(1);
});

test("a photo that never arrives holds the print up only until the limit", async ({ page }) => {
  await recordPrints(page);
  await page.clock.install({ time: new Date(TODAY) });
  await page.route("**/_next/image**", () => {});
  await openDashboard(page, tripWithPhotos());
  await stopTime(page);
  await printButton(page).click();
  await expect(printButton(page)).toHaveAttribute("aria-busy", "true");
  await printButton(page).click({ force: true });
  await printButton(page).click({ force: true });
  await page.clock.runFor(PRINT_WAIT_MS - 1);
  expect(await prints(page)).toHaveLength(0);

  await page.clock.runFor(1);
  await expect.poll(async () => (await prints(page)).length).toBe(1);
  await expect(printButton(page)).toBeEnabled();
  await page.clock.runFor(2 * PRINT_WAIT_MS);
  expect(await prints(page)).toHaveLength(1);
});

test("photos that fail do not stop the print", async ({ page }) => {
  await recordPrints(page);
  await page.route("**/_next/image**", (route) => route.fulfill({ status: 500 }));
  await openDashboard(page, longTrip());
  await printButton(page).click();
  await expect.poll(async () => (await prints(page)).length).toBe(1);
  // The browser logs each failed photo.
  const logged = errors;
  errors = [];
  expect(logged.length).toBeGreaterThan(0);
  expect(logged.filter((text) => !text.startsWith("Failed to load resource"))).toEqual([]);
});

test("the print waits for a slow route", async ({ page }) => {
  await recordPrints(page);
  await page.clock.install({ time: new Date(TODAY) });
  await page.clock.pauseAt(new Date(TODAY));
  const [day1, ...rest] = PLANNED_TRIP.days;
  const slow = { id: "slow", placeId: SLOW_PLACE_ID, label: "Slow Lighthouse" };
  await store(
    page,
    JSON.stringify({ ...PLANNED_TRIP, days: [{ ...day1, stops: [day1.stops[0], slow] }, ...rest] }),
  );
  await page.goto("/dashboard");
  const travel = section(page, "Trip totals").getByText("Adding up", { exact: true });
  await expect(travel).toBeVisible();

  // The click comes 1 second after the route was requested, so the route arrives before the limit.
  await page.clock.runFor(1000);
  await printButton(page).click();
  await expect(printButton(page)).toHaveAttribute("aria-busy", "true");
  await page.clock.runFor(FAKE_SLOW_DELAY_MS - 1100);
  expect(await prints(page)).toHaveLength(0);

  await page.clock.runFor(600);
  await expect.poll(async () => (await prints(page)).length).toBe(1);
  expect((await prints(page))[0].text).not.toContain("Adding up");
});

test("leaving for the planner cancels the print", async ({ page }) => {
  await recordPrints(page);
  await page.clock.install({ time: new Date(TODAY) });
  await page.route("**/_next/image**", () => {});
  await openDashboard(page, tripWithPhotos());
  await stopTime(page);
  await printButton(page).click();
  await expect(printButton(page)).toHaveAttribute("aria-busy", "true");
  await view(page, "Planner").click();
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
  await expect(printButton(page)).toHaveCount(0);
  await view(page, "Dashboard").click();
  await expect(printButton(page)).toBeEnabled();
  await page.clock.runFor(2 * PRINT_WAIT_MS);
  expect(await prints(page)).toHaveLength(0);

  await printButton(page).click();
  await page.clock.runFor(PRINT_WAIT_MS);
  await expect.poll(async () => (await prints(page)).length).toBe(1);
});

test("a trip without places has no print button", async ({ page }) => {
  await store(page, JSON.stringify({ ...PLANNED_TRIP, days: PLANNED_TRIP.days.map(({ id }) => ({ id, stops: [] })) }));
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Nothing to show yet" })).toBeVisible();
  await expect(printButton(page)).toHaveCount(0);
});

for (const width of [360, 768, 1440]) {
  test(`the button leaves the view switch in place at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install({ time: new Date(TODAY) });
    await page.route("**/_next/image**", () => {});
    await openDashboard(page, tripWithPhotos());
    await stopTime(page);
    const before = await navigation(page).boundingBox();
    expect(before).not.toBeNull();
    await printButton(page).click();
    await expect(printButton(page)).toHaveAttribute("aria-busy", "true");
    await expect(saveStatus(page)).toBeVisible();
    expect(await navigation(page).boundingBox()).toEqual(before);
    expect(await horizontalOverflow(page)).toBe(0);

    await view(page, "Planner").click();
    await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
    await expect(printButton(page)).toHaveCount(0);
    expect(await navigation(page).boundingBox()).toEqual(before);
  });
}

const pageCount = (pdf: Buffer) => pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;

// How the pages look is checked by eye, in the PDFs attached to the test results.
for (const { name, trip, minPages, maxPages } of [
  { name: "a short trip", trip: { ...PLANNED_TRIP, checklist: defaultChecklist() }, minPages: 1, maxPages: 5 },
  {
    name: "a long trip with long notes",
    trip: {
      ...longTrip(),
      checklist: defaultChecklist(),
      notes: Array.from({ length: 200 }, (_, index) => `Line ${index + 1}`).join("\n"),
    },
    minPages: 2,
    // With only one of its days on each page it would be about 30.
    maxPages: 24,
  },
  {
    name: "a trip without a start date",
    trip: { ...PLANNED_TRIP, startDate: undefined, checklist: defaultChecklist() },
    minPages: 1,
    maxPages: 5,
  },
]) {
  test(`${name} becomes a PDF on A4 and US Letter`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "The paper is the same for both");
    await openDashboard(page, trip);
    for (const format of ["A4", "Letter"]) {
      const pdf = await page.pdf({ format, preferCSSPageSize: false });
      await testInfo.attach(`${format}.pdf`, { body: pdf, contentType: "application/pdf" });
      expect(pageCount(pdf)).toBeGreaterThanOrEqual(minPages);
      expect(pageCount(pdf)).toBeLessThanOrEqual(maxPages);
    }
  });
}
