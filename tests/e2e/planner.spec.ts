import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Stop, TripDoc } from "../../src/core/trip";
import {
  collectErrors,
  expectDays,
  horizontalOverflow,
  longTrip,
  openHome,
  placeCards,
  PLANNED_TRIP,
  SAVED_TRIP,
  savedTrip,
  store,
} from "./helpers";

let errors: string[];

test.beforeEach(({ page }) => {
  errors = collectErrors(page);
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const nameField = (page: Page) => page.getByRole("textbox", { name: "Trip name" });
const title = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

async function openPlanner(page: Page, trip = SAVED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(nameField(page)).toBeVisible();
}

test("the header shows the name, destination, length and save status", async ({ page }) => {
  await openPlanner(page);
  await expect(nameField(page)).toHaveValue("Goa and Hampi");
  await expect(title(page, "Goa and Hampi")).toBeVisible();
  const header = page.getByRole("banner");
  await expect(header.getByText("Goa,", { exact: true })).toBeVisible();
  await expect(header.getByText("16 to 20 January, 5 days", { exact: true })).toBeVisible();
  await expect(header.getByRole("status")).toHaveText("Saved on this device");
});

for (const { how, leave } of [
  { how: "Enter", leave: (page: Page) => page.keyboard.press("Enter") },
  { how: "leaving the field", leave: (page: Page) => page.keyboard.press("Tab") },
]) {
  test(`renaming with ${how} is saved and survives a refresh`, async ({ page }) => {
    await openPlanner(page);
    await nameField(page).fill("  Beach week ");
    expect((await savedTrip(page)).title).toBe("Goa and Hampi");
    await leave(page);
    await expect(nameField(page)).not.toBeFocused();
    await expect(nameField(page)).toHaveValue("Beach week");
    await expect(title(page, "Beach week")).toBeVisible();
    expect((await savedTrip(page)).title).toBe("Beach week");

    await page.reload();
    await expect(nameField(page)).toHaveValue("Beach week");
  });
}

for (const { what, text, key } of [
  { what: "Escape", text: "Beach week", key: "Escape" },
  { what: "a blank name", text: "   ", key: "Enter" },
]) {
  test(`${what} keeps the old name`, async ({ page }) => {
    await openPlanner(page);
    await nameField(page).fill(text);
    await page.keyboard.press(key);
    await expect(nameField(page)).not.toBeFocused();
    await expect(nameField(page)).toHaveValue("Goa and Hampi");
    expect(await savedTrip(page)).toEqual(SAVED_TRIP);
  });
}

test("visiting the name of a trip without a title does not store the fallback", async ({ page }) => {
  await openPlanner(page, { ...SAVED_TRIP, title: "" });
  await expect(nameField(page)).toHaveValue("Trip to Goa");
  await nameField(page).focus();
  await page.keyboard.press("Enter");
  await expect(nameField(page)).not.toBeFocused();
  expect((await savedTrip(page)).title).toBe("");
});

test("typing a name and reloading at once keeps the new name", async ({ page }) => {
  await openPlanner(page);
  await nameField(page).fill("Beach week");
  await page.reload();
  await expect(nameField(page)).toHaveValue("Beach week");
  expect((await savedTrip(page)).title).toBe("Beach week");
});

test("typing a name and pressing Back keeps the new name", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await openHome(page);
  await page.getByRole("link", { name: "Continue planning" }).click();
  await nameField(page).fill("Beach week");
  await page.goBack();
  await expect(page.getByRole("region", { name: "Saved trip" })).toContainText("Beach week");
  expect((await savedTrip(page)).title).toBe("Beach week");

  await page.goForward();
  await expect(nameField(page)).toHaveValue("Beach week");
});

test("the switch opens both views, which share the trip name", async ({ page }) => {
  await openPlanner(page);
  const views = page.getByRole("navigation", { name: "View" });
  const planner = views.getByRole("link", { name: "Planner" });
  const dashboard = views.getByRole("link", { name: "Dashboard" });
  await expect(planner).toHaveAttribute("aria-current", "page");
  await expect(dashboard).not.toHaveAttribute("aria-current");

  await nameField(page).fill("Beach week");
  await dashboard.click();
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("heading", { level: 2, name: "Nothing to show yet" }),
  ).toBeVisible();
  await expect(dashboard).toHaveAttribute("aria-current", "page");
  await expect(planner).not.toHaveAttribute("aria-current");
  await expect(title(page, "Beach week")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(nameField(page)).toHaveCount(0);

  await planner.click();
  await expect(page).toHaveURL("/planner");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(5);
  await expect(planner).toHaveAttribute("aria-current", "page");
  await expect(nameField(page)).toHaveValue("Beach week");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

for (const path of ["/planner", "/dashboard"]) {
  test(`${path} without a trip goes to Home, and Back does not return to it`, async ({ page }) => {
    await page.goto("/dev/components");
    await page.goto(path);
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("form", { name: "New trip" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/dev/components");
  });
}

test("a trip created after the redirect opens in the planner", async ({ page }) => {
  await page.goto("/planner");
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Goa", exact: true }).click();
  await page.getByRole("button", { name: "Start planning" }).click();
  await expect(title(page, "Trip to Goa")).toBeVisible();
  // Next.js kept the empty planner from the redirect, which must not redirect again.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL("/planner");
});

test("the planner with an unreadable trip goes to Home, which explains it", async ({ page }) => {
  await store(page, '{"version":1,"title":');
  await page.goto("/planner");
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("status").filter({ hasText: "We couldn't open your saved trip" }),
  ).toBeVisible();
});

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return box;
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const row = (page: Page, day: string) =>
  page.getByRole("group", { name: `Places on ${day}`, exact: true });

/** Shown only on a day without places. */
const addFirstButtons = (within: Page | Locator) =>
  within.getByRole("button", { name: "Add a place", exact: true });

const PLANNED_DAYS = [
  {
    date: "Saturday 16 January",
    cards: ["Goa Airport", "Baga Beach", "Fort Aguada", "Sea View Hotel"],
  },
  { date: "Sunday 17 January", cards: ["Old Goa Church", "Spice Farm"] },
  { date: "Monday 18 January", cards: ["Palolem Beach", "Palm Hostel"] },
  { date: "Tuesday 19 January", cards: [] },
  { date: "Wednesday 20 January", cards: ["Stone Temple", "Garden tableDinner at Maria's"] },
];

test("each day shows its date and its places in order", async ({ page }) => {
  await openPlanner(page, PLANNED_TRIP);
  await expectDays(
    page,
    PLANNED_DAYS.map((day) => day.date),
  );
  for (const { date, cards } of PLANNED_DAYS) {
    const panel = dayPanel(page, date);
    await expect(placeCards(panel)).toHaveText(cards);
    await expect(addFirstButtons(panel)).toHaveCount(cards.length === 0 ? 1 : 0);
    // One before each card and one after the last.
    await expect(panel.getByRole("button", { name: /^Add a place (before|at the end)/ })).toHaveCount(
      cards.length === 0 ? 0 : cards.length + 1,
    );
    await expect(row(page, date)).toHaveCount(cards.length === 0 ? 0 : 1);
  }
  const heading = page.getByRole("heading", { name: "Saturday 16 January" });
  for (const text of ["16", "Saturday", "January"]) {
    await expect(heading.getByText(text, { exact: true })).toBeVisible();
  }
});

test("a trip without a start date shows day numbers and no dates", async ({ page }) => {
  await openPlanner(page, { ...PLANNED_TRIP, startDate: undefined });
  const names = PLANNED_DAYS.map((_, index) => `Day ${index + 1}`);
  await expectDays(page, names);
  await expect(row(page, "Day 1")).toBeVisible();
  for (const name of names) {
    const panel = dayPanel(page, name);
    await expect(panel.getByRole("heading")).toHaveText(name);
    await expect(panel).not.toContainText(
      /(mon|tues|wednes|thurs|fri|satur|sun)day|january|february/i,
    );
  }
});

test("only the gap before the trip's first place has no line", async ({ page }) => {
  // The first day is empty, so the trip starts on day 2.
  const [first, ...others] = PLANNED_TRIP.days;
  await openPlanner(page, { ...PLANNED_TRIP, days: [{ id: "d0", stops: [] }, first, ...others] });
  // Two in each gap, one on each side of the button.
  const lines = (day: string) => row(page, day).locator(".bg-line");
  await expect(lines("Sunday 17 January")).toHaveCount(6);
  await expect(lines("Monday 18 January")).toHaveCount(4);
  // After an empty day.
  await expect(lines("Thursday 21 January")).toHaveCount(4);
});

test("a long row scrolls sideways, and the date and the page stay in place", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openPlanner(page, PLANNED_TRIP);
  const [{ date }] = PLANNED_DAYS;
  const heading = dayPanel(page, date).getByRole("heading");
  const lastCard = row(page, date).getByText("Sea View Hotel");
  const before = await boxOf(heading);
  await expect(lastCard).not.toBeInViewport({ ratio: 1 });

  await row(page, date).evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(lastCard).toBeInViewport({ ratio: 1 });
  expect(await boxOf(heading)).toEqual(before);
  expect(await horizontalOverflow(page)).toBe(0);
});

test("the first places of the days line up", async ({ page }) => {
  await openPlanner(page, PLANNED_TRIP);
  const [first, second, third] = await Promise.all(
    PLANNED_DAYS.slice(0, 3).map(({ date }) => boxOf(row(page, date).locator(".w-stop-card").first())),
  );
  expect(second.x).toBe(first.x);
  expect(third.x).toBe(first.x);
});

test("moving with Tab to a card outside the view scrolls it into view", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await openPlanner(page, PLANNED_TRIP);
  const firstRow = row(page, PLANNED_DAYS[0].date);
  const card = (name: string) => firstRow.getByRole("button", { name: `Edit ${name}`, exact: true });
  await expect(card("Sea View Hotel")).not.toBeInViewport();

  await card("Goa Airport").focus();
  for (const name of ["Baga Beach", "Fort Aguada", "Sea View Hotel"]) {
    // On the way are the card's delete button, the travel to the next card and the button that
    // adds a place between them.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(card(name)).toBeFocused();
    await expect(card(name)).toBeInViewport({ ratio: 1 });
  }
  expect(await firstRow.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});

const DAY_2 = PLANNED_DAYS[1].date;
const HINT = "Where are you staying?";
const backButton = (page: Page, day: string) =>
  dayPanel(page, day).getByRole("button", { name: /^Back to/ });
const stayHereButton = (page: Page, day: string) =>
  dayPanel(page, day).getByRole("button", { name: "I'm staying here", exact: true });

/** The buttons of the Stay Indicator, without the ones for places and travel. */
const stayButtons = (within: Locator) =>
  within.getByRole("button", { name: /^(?!Add a place|Edit |Delete |Travel from )/ });

/** The planned trip with other places on its first day. */
const withFirstDay = (stops: Stop[]): TripDoc => ({
  ...PLANNED_TRIP,
  days: [{ id: "d1", stops }, ...PLANNED_TRIP.days.slice(1)],
});

test("each day shows its stay", async ({ page }) => {
  await openPlanner(page, PLANNED_TRIP);
  const [day1, day2, day3, day4, day5] = PLANNED_DAYS.map(({ date }) => dayPanel(page, date));
  await expect(day1).toContainText("Staying at Sea View Hotel");
  await expect(day2).toContainText(HINT);
  await expect(stayButtons(day2)).toHaveText(["Back to Sea View Hotel", "I'm staying here"]);
  await expect(day3).toContainText("Staying at Palm Hostel");
  await expect(day4).toContainText("Still at Palm Hostel");
  // Its last card is not a hotel, but the final day has no night.
  await expect(day5).toContainText("Trip ends");
  await expect(page.getByText(HINT)).toHaveCount(1);
  await expect(stayButtons(page.getByRole("main"))).toHaveCount(2);
});

for (const { how, use } of [
  { how: "a click", use: (button: Locator) => button.click() },
  { how: "the keyboard", use: (button: Locator) => button.press("Enter") },
]) {
  test(`going back to the hotel with ${how} adds its card and is saved`, async ({ page }) => {
    // Narrow enough that the new card does not fit in the row.
    await page.setViewportSize({ width: 900, height: 720 });
    await openPlanner(page, PLANNED_TRIP);
    await use(backButton(page, DAY_2));

    const cards = ["Old Goa Church", "Spice Farm", "Sea View Hotel"];
    const panel = dayPanel(page, DAY_2);
    await expect(placeCards(panel)).toHaveText(cards);
    await expect(page.locator(":focus")).toHaveText("Staying at Sea View Hotel");
    await expect(stayButtons(panel)).toHaveCount(0);
    await expect(row(page, DAY_2).getByText("Sea View Hotel")).toBeInViewport({ ratio: 1 });
    expect(await row(page, DAY_2).evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

    await page.reload();
    await expect(panel).toContainText("Staying at Sea View Hotel");
    await expect(placeCards(panel)).toHaveText(cards);
  });

  test(`staying at the last place with ${how} adds no card and is saved`, async ({ page }) => {
    await openPlanner(page, PLANNED_TRIP);
    await use(stayHereButton(page, DAY_2));

    const panel = dayPanel(page, DAY_2);
    await expect(page.locator(":focus")).toHaveText("Staying at Spice Farm");
    await expect(stayButtons(panel)).toHaveCount(0);
    await expect(placeCards(panel)).toHaveText(["Old Goa Church", "Spice Farm"]);

    await page.reload();
    await expect(panel).toContainText("Staying at Spice Farm");
    await expect(placeCards(panel)).toHaveText(["Old Goa Church", "Spice Farm"]);
  });
}

for (const { what, stops } of [
  { what: "no earlier hotel", stops: [] },
  {
    what: "a custom card as the nearest earlier hotel",
    stops: [
      ...PLANNED_TRIP.days[0].stops,
      { id: "aunt", label: "Aunt's house", isLodging: true },
    ],
  },
]) {
  test(`the hint with ${what} only offers to stay here`, async ({ page }) => {
    await openPlanner(page, withFirstDay(stops));
    const panel = dayPanel(page, DAY_2);
    await expect(panel).toContainText(HINT);
    await expect(stayButtons(panel)).toHaveText(["I'm staying here"]);
  });
}

test("a first day without places has no stay yet", async ({ page }) => {
  await openPlanner(page, withFirstDay([]));
  await expect(dayPanel(page, PLANNED_DAYS[0].date)).toContainText("No stay yet");
});

test("a one-day trip shows that the trip ends", async ({ page }) => {
  await openPlanner(page, { ...PLANNED_TRIP, days: PLANNED_TRIP.days.slice(0, 1) });
  await expect(dayPanel(page, PLANNED_DAYS[0].date)).toContainText("Trip ends");
});

test("a long hotel name stays inside the date column", async ({ page }) => {
  const label = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch Hotel";
  await openPlanner(
    page,
    withFirstDay([{ id: "long", placeId: "fake-sea-view-hotel", label, isLodging: true }]),
  );
  const [day1] = PLANNED_DAYS;
  const name = dayPanel(page, day1.date).getByText(label).first();
  for (const [day, content] of [
    [day1.date, name],
    [DAY_2, backButton(page, DAY_2)],
  ] as const) {
    await expect(content).toContainText(label);
    const { x, width } = await boxOf(content);
    expect(x + width).toBeLessThanOrEqual((await boxOf(row(page, day))).x);
    // Text can stick out of its box.
    const overflow = await content.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test("a new trip can be renamed, refreshed and continued from Home", async ({ page }) => {
  const { submit, card } = await openHome(page);
  await card("Goa").click();
  await submit.click();
  await expect(page).toHaveURL("/planner");
  await expect(addFirstButtons(page)).toHaveCount(3);

  await nameField(page).fill("Beach week");
  await page.keyboard.press("Enter");
  await expect(title(page, "Beach week")).toBeVisible();
  const renamed = await savedTrip(page);
  expect(renamed.title).toBe("Beach week");

  await page.reload();
  await expect(nameField(page)).toHaveValue("Beach week");
  await expect(addFirstButtons(page)).toHaveCount(3);

  await page.goto("/");
  await page.getByRole("link", { name: "Continue planning" }).click();
  await expect(page).toHaveURL("/planner");
  await expect(nameField(page)).toHaveValue("Beach week");
  await expect(addFirstButtons(page)).toHaveCount(3);
  expect(await savedTrip(page)).toEqual(renamed);
});

test("a hint action is still there after visiting the dashboard", async ({ page }) => {
  await openPlanner(page, PLANNED_TRIP);
  await backButton(page, DAY_2).click();
  const views = page.getByRole("navigation", { name: "View" });
  await views.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL("/dashboard");
  await views.getByRole("link", { name: "Planner" }).click();
  await expect(page).toHaveURL("/planner");

  const panel = dayPanel(page, DAY_2);
  await expect(panel).toContainText("Staying at Sea View Hotel");
  await expect(placeCards(panel)).toHaveText([
    "Old Goa Church",
    "Spice Farm",
    "Sea View Hotel",
  ]);
});

test("a 30-day trip shows every place, and its last row scrolls to the end", async ({ page }) => {
  await openPlanner(page, longTrip());
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(30);
  await expect(placeCards(page.getByRole("main").getByRole("group"))).toHaveCount(300);
  expect(await horizontalOverflow(page)).toBe(0);

  const lastRow = row(page, "Sunday 14 February");
  const lastCard = placeCards(lastRow).last();
  await lastRow.scrollIntoViewIfNeeded();
  await expect(lastCard).not.toBeInViewport();
  await lastRow.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(lastCard).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBe(0);
});

test("a place on several days shows its photo on each", async ({ page }) => {
  const days = ["d1", "d2", "d3"].map((id) => ({
    id,
    stops: [{ id: `${id}-goa`, placeId: "fake-goa", label: `Goa on ${id}` }],
  }));
  await openPlanner(page, { ...SAVED_TRIP, days });
  const cards = placeCards(page.getByRole("main").getByRole("group"));
  await expect(cards).toHaveText(["Goa on d1", "Goa on d2", "Goa on d3"]);
  for (const card of await cards.all()) {
    await card.scrollIntoViewIfNeeded();
    const image = card.locator("img");
    await expect(image).toHaveCount(1);
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
  }
});

test("no clock times on the planner, its pop-ups or the dashboard", async ({ page }) => {
  const clockTime = /\b\d{1,2}:\d{2}\b|\b\d{1,2}\s?(am|pm)\b/i;
  await openPlanner(page, PLANNED_TRIP);
  await expect(page.getByText("Garden table")).toBeVisible();
  const connector = page.getByRole("button", { name: /^Travel from Baga Beach to Fort Aguada/ });
  await expect(connector).toHaveAccessibleName(/ min, .* km$/);
  await expect(page.getByRole("button", { name: /^Travel from .*calculating$/ })).toHaveCount(0);
  expect(await page.locator("body").innerText()).not.toMatch(clockTime);

  await connector.click();
  const details = page.getByRole("group", { name: /^Travel from / });
  await expect(details).toContainText("11 min");
  expect(await details.innerText()).not.toMatch(clockTime);

  const dialog = page.getByRole("dialog");
  await details.getByRole("button", { name: "Change travel" }).click();
  await dialog.getByRole("radio", { name: "Custom" }).check();
  await expect(dialog.getByRole("textbox", { name: "Hours" })).toBeVisible();
  expect(await dialog.innerText()).not.toMatch(clockTime);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit Garden table" }).click();
  await expect(dialog.getByRole("textbox", { name: "Note" })).toBeVisible();
  expect(await dialog.innerText()).not.toMatch(clockTime);
  await dialog.press("Escape");

  await page.getByRole("button", { name: "Add a place before Garden table" }).click();
  await dialog.getByRole("combobox").fill("Hampi");
  const result = dialog.getByRole("option", { name: "Hampi" }).first();
  await expect(result).toBeVisible();
  expect(await dialog.innerText()).not.toMatch(clockTime);
  await result.click();
  await expect(dialog.getByRole("button", { name: "Add place" })).not.toHaveAttribute("aria-busy");
  expect(await dialog.innerText()).not.toMatch(clockTime);

  await page.goto("/dashboard");
  // The text below it changes once every travel time has loaded.
  await expect(page.getByRole("region", { name: "Trip totals" })).toContainText(/Between all|missing/);
  expect(await page.locator("body").innerText()).not.toMatch(clockTime);
});

const LONG_CARD = "Place with long text";
const PLACE_CARDS = [
  { example: "Place with a photo", name: "Goa with friends", hasPhoto: true },
  { example: "Place with a note", name: "Fort Aguada", hasPhoto: true },
  { example: "Custom place, no photo", name: "Garden table", hasPhoto: false },
  { example: LONG_CARD, name: /^Llanfair/, hasPhoto: true },
  { example: "Place that cannot be found", name: "Lost Lagoon", hasPhoto: false },
];

async function openPlaceCard(page: Page, example: string) {
  await page.goto("/dev/components");
  const demo = page.getByRole("group", { name: example, exact: true });
  await demo.scrollIntoViewIfNeeded();
  // The photo has an empty `alt`, so it has no `img` role.
  return { demo, card: demo.locator(".bg-card"), image: demo.locator("img") };
}

for (const { example, name, hasPhoto } of PLACE_CARDS) {
  test(`place card: ${example}`, async ({ page }) => {
    const { demo, card, image } = await openPlaceCard(page, example);
    await expect(demo.getByText(name)).toBeVisible();
    if (hasPhoto) {
      await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
        .toBeGreaterThan(0);
    } else {
      // Longer than a lookup takes, so a late photo would show.
      await page.waitForTimeout(600);
      await expect(image).toHaveCount(0);
    }
    expect(await boxOf(card)).toMatchObject({ width: 172, height: 122 });
  });
}

test("a place card shows its note on one line", async ({ page }) => {
  const { demo } = await openPlaceCard(page, "Place with a note");
  const note = demo.getByText("Bring water and a hat");
  await expect(note).toBeVisible();
  await expect(note).toHaveCSS("height", "20px");
  await expect(page.getByText("Dinner at Maria's")).toBeVisible();
});

test("a long name and note stay inside the place card", async ({ page }) => {
  const { demo, card, image } = await openPlaceCard(page, LONG_CARD);
  await expect(image).toBeVisible();
  const title = demo.getByText(/^Llanfair/);
  const note = demo.getByText(/^Ask at the desk/);
  await expect(title).toHaveCSS("height", "48px");
  await expect(note).toHaveCSS("height", "20px");
  await expect(note).toHaveCSS("text-overflow", "ellipsis");

  const outer = await boxOf(card);
  for (const text of [title, note]) {
    const box = await boxOf(text);
    expect(box.x).toBeGreaterThanOrEqual(outer.x);
    expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(box.y).toBeGreaterThanOrEqual(outer.y);
    expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height);
  }
});

test("a place card whose photo does not load shows its name and no image", async ({ page }) => {
  // Held back until the image is on the page, so the test cannot pass before it was tried.
  const { promise: imageShown, resolve: failPhotos } = Promise.withResolvers<void>();
  await page.route("**/_next/image?*", async (route) => {
    await imageShown;
    await route.abort();
  });
  const { demo, card, image } = await openPlaceCard(page, "Place with a photo");
  await expect(image).toHaveCount(1);
  failPhotos();
  await expect(image).toHaveCount(0);
  await expect(demo.getByText("Goa with friends")).toBeVisible();
  expect(await boxOf(card)).toMatchObject({ width: 172, height: 122 });
  // Each blocked request logs an error, so this test does not check for them.
  errors = [];
});
