import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import type { TripDoc } from "../../src/core/trip";
import { FAKE_DELAY_MS, FAKE_SLOW_DELAY_MS } from "../../src/providers/fake";
import {
  collectErrors,
  horizontalOverflow,
  longTrip,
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

const DAY_1 = "Saturday 16 January";
const DAY_2 = "Sunday 17 January";
const DAY_4 = "Tuesday 19 January"; // no places
const DAY_5 = "Wednesday 20 January";

const AT_THE_END = "Add a place at the end";

async function openPlanner(page: Page, trip: TripDoc = PLANNED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await expect(page.getByRole("textbox", { name: "Trip name" })).toBeVisible();
}

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

async function openAdd(page: Page, day: string, button: string) {
  const opener = dayPanel(page, day).getByRole("button", { name: button, exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: `Add a place to ${day}`, exact: true });
  await expect(dialog).toBeVisible();
  const search = dialog.getByRole("combobox", { name: "Search for a place" });
  await expect(search).toBeFocused();
  const find = (name: string) => dialog.getByRole("button", { name, exact: true });
  return {
    opener,
    dialog,
    search,
    name: dialog.getByRole("textbox", { name: "Name" }),
    note: dialog.getByRole("textbox", { name: "Note" }),
    ownCard: find("Add your own card"),
    back: find("Back to search"),
    addPlace: find("Add place"),
    addCard: find("Add card"),
    async pick(place: string) {
      await search.fill(place);
      await dialog.getByRole("option", { name: place }).first().click();
    },
  };
}

type AddPopUp = Awaited<ReturnType<typeof openAdd>>;

async function expectFocusedCard(page: Page, card: Locator, text: string) {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card).toHaveText(text);
  await expect(card.getByRole("button", { name: /^Edit / })).toBeFocused();
  await expect(card.locator(":focus")).toBeInViewport({ ratio: 1 });
}

for (const { where, day, button, index, before } of [
  { where: "at the start", day: DAY_2, button: "Add a place before Old Goa Church", index: 0, before: ["Old Goa Church", "Spice Farm"] },
  { where: "in the middle", day: DAY_2, button: "Add a place before Spice Farm", index: 1, before: ["Old Goa Church", "Spice Farm"] },
  { where: "at the end", day: DAY_2, button: AT_THE_END, index: 2, before: ["Old Goa Church", "Spice Farm"] },
  { where: "on an empty day", day: DAY_4, button: "Add a place", index: 0, before: [] },
]) {
  test(`a place added ${where} lands there and gets focus`, async ({ page }) => {
    await openPlanner(page);
    const popUp = await openAdd(page, day, button);
    await popUp.pick("Hampi");
    await expect(popUp.name).toBeFocused();
    await expect(popUp.name).toHaveValue("Hampi");
    await popUp.addPlace.click();

    const cards = dayPanel(page, day).getByRole("listitem");
    const expected = before.toSpliced(index, 0, "Hampi");
    await expect(cards).toHaveText(expected);
    await expectFocusedCard(page, cards.nth(index), "Hampi");

    await page.reload();
    await expect(cards).toHaveText(expected);
    const saved = (await savedTrip(page)).days.find((_, i) => i === (day === DAY_2 ? 1 : 3));
    const { id, ...stop } = saved!.stops[index];
    expect(id).toBeTruthy();
    // Not a hotel, so `isLodging` is left out.
    expect(stop).toEqual({ placeId: "fake-hampi", label: "Hampi" });
  });
}

test("a trip's first place can be added with only the keyboard, with its own name and note", async ({
  page,
}) => {
  await openPlanner(page, SAVED_TRIP);
  const opener = dayPanel(page, DAY_1).getByRole("button", { name: "Add a place", exact: true });
  await opener.press("Enter");
  await expect(page.getByRole("combobox", { name: "Search for a place" })).toBeFocused();
  await page.keyboard.type("baga beach");
  await expect(page.getByRole("option", { name: "Baga Beach" })).toBeVisible();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox", { name: "Name" })).toBeFocused();
  await expect(dialog.getByText("Baga, Goa, India")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Add place" })).not.toHaveAttribute("aria-busy");
  await page.keyboard.press("End");
  await page.keyboard.type(" at dusk");
  await page.keyboard.press("Tab");
  await page.keyboard.type("Bring towels");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");

  const cards = dayPanel(page, DAY_1).getByRole("listitem");
  await expect(cards).toHaveText(["Baga Beach at duskBring towels"]);
  await expectFocusedCard(page, cards.first(), "Baga Beach at duskBring towels");
});

test("the new card is scrolled into view in a long row", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await openPlanner(page);
  const popUp = await openAdd(page, DAY_1, AT_THE_END);
  await popUp.pick("Hampi");
  await popUp.addPlace.click();
  const cards = dayPanel(page, DAY_1).getByRole("listitem");
  await expect(cards).toHaveCount(5);
  await expectFocusedCard(page, cards.last(), "Hampi");
});

test("a hotel added last becomes that night's stay", async ({ page }) => {
  await openPlanner(page);
  await expect(dayPanel(page, DAY_2)).toContainText("Where are you staying?");
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  await popUp.pick("Palm Hostel");
  await popUp.addPlace.click();
  await expect(dayPanel(page, DAY_2)).toContainText("Staying at Palm Hostel");
  expect((await savedTrip(page)).days[1].stops[2]).toMatchObject({ isLodging: true });
});

test("the same place can be added twice", async ({ page }) => {
  await openPlanner(page);
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  await popUp.pick("Spice Farm");
  await popUp.addPlace.click();
  await expect(dayPanel(page, DAY_2).getByRole("listitem")).toHaveText([
    "Old Goa Church",
    "Spice Farm",
    "Spice Farm",
  ]);
});

const STEPS: { step: string; go: (popUp: AddPopUp) => Promise<void> }[] = [
  {
    step: "search",
    go: async ({ search }) => {
      await search.fill("ha");
    },
  },
  {
    step: "preview",
    go: async ({ pick, name }) => {
      await pick("Hampi");
      await name.fill("Changed");
    },
  },
  {
    step: "custom card",
    go: async ({ ownCard, name }) => {
      await ownCard.click();
      await name.fill("Changed");
    },
  },
];

for (const { step, go } of STEPS) {
  for (const { how, close } of [
    { how: "Escape", close: ({ dialog }: AddPopUp) => dialog.press("Escape") },
    {
      how: "the close button",
      close: ({ dialog }: AddPopUp) => dialog.getByRole("button", { name: "Close" }).click(),
    },
    // Only the search step has Cancel.
    ...(step === "search"
      ? [
          {
            how: "Cancel",
            close: ({ dialog }: AddPopUp) => dialog.getByRole("button", { name: "Cancel" }).click(),
          },
        ]
      : []),
  ]) {
    test(`leaving the ${step} step with ${how} changes nothing`, async ({ page }) => {
      await openPlanner(page);
      const popUp = await openAdd(page, DAY_2, "Add a place before Spice Farm");
      await go(popUp);
      await close(popUp);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(popUp.opener).toBeFocused();
      expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
    });
  }
}

for (const { text, message } of [
  { text: "fail", message: "Search isn't working right now." },
  { text: "Grandma's house", message: "No places found" },
]) {
  test(`searching for "${text}" still allows a custom card`, async ({ page }) => {
    await openPlanner(page);
    const popUp = await openAdd(page, DAY_2, AT_THE_END);
    await popUp.search.fill(` ${text} `);
    await expect(popUp.dialog.getByText(message)).toBeVisible();
    await popUp.ownCard.click();
    await expect(popUp.name).toBeFocused();
    await expect(popUp.name).toHaveValue(text);
    await popUp.addCard.click();

    const cards = dayPanel(page, DAY_2).getByRole("listitem");
    await expect(cards).toHaveText(["Old Goa Church", "Spice Farm", text]);
    await expectFocusedCard(page, cards.last(), text);
    const { id, ...stop } = (await savedTrip(page)).days[1].stops[2];
    expect(id).toBeTruthy();
    expect(stop).toEqual({ label: text });
  });
}

test("going back to the search keeps its text and moves focus there", async ({ page }) => {
  await openPlanner(page);
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  await popUp.search.fill("My garden");
  await popUp.ownCard.click();
  await popUp.back.click();
  await expect(popUp.search).toBeFocused();
  await expect(popUp.search).toHaveValue("My garden");

  await popUp.pick("Hampi");
  await popUp.back.click();
  await expect(popUp.search).toBeFocused();
  await expect(popUp.search).toHaveValue("Hampi");
  await popUp.ownCard.click();
  await expect(popUp.name).toHaveValue("Hampi");
});

test("a place waits for its details, also with Enter, and an earlier pick does not end the wait", async ({
  page,
}) => {
  await openPlanner(page);
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  // Holds back the page's timers, and with them the details.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60_000);

  async function pickPaused(place: string) {
    await popUp.search.fill(place);
    await page.clock.runFor(2 * FAKE_DELAY_MS + 100);
    await popUp.dialog.getByRole("option", { name: place }).click();
    await expect(popUp.addPlace).toHaveAttribute("aria-busy", "true");
  }

  await pickPaused("Palm Hostel");
  await popUp.back.click();
  await pickPaused("Slow Lighthouse");
  // The hostel's details have arrived by now, and the lighthouse's have not.
  await page.clock.runFor(FAKE_DELAY_MS + 100);
  await expect(popUp.addPlace).toHaveAttribute("aria-busy", "true");
  await popUp.name.press("Enter");
  await expect(popUp.dialog).toBeVisible();
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);

  await page.clock.runFor(3000);
  await expect(popUp.addPlace).not.toHaveAttribute("aria-busy");
  await popUp.name.press("Enter");
  await expect(dayPanel(page, DAY_2).getByRole("listitem").last()).toHaveText("Slow Lighthouse");
  expect((await savedTrip(page)).days[1].stops[2]).not.toHaveProperty("isLodging");
});

test("an earlier pick's late details change nothing", async ({ page }) => {
  await openPlanner(page);
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  await popUp.pick("Slow Lighthouse");
  await popUp.back.click();
  await popUp.pick("Palm Hostel");
  await expect(popUp.addPlace).not.toHaveAttribute("aria-busy");
  await popUp.addPlace.click();
  await expect(dayPanel(page, DAY_2)).toContainText("Staying at Palm Hostel");
  const saved = await savedTrip(page);

  await page.waitForTimeout(FAKE_SLOW_DELAY_MS);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(dayPanel(page, DAY_2)).toContainText("Staying at Palm Hostel");
  expect(await savedTrip(page)).toEqual(saved);
});

test("places near the destination are listed first, before the others", async ({ page }) => {
  await openPlanner(page, {
    ...SAVED_TRIP,
    destination: { placeId: "fake-bengaluru", label: "Bengaluru" },
  });
  const popUp = await openAdd(page, DAY_1, "Add a place");
  await popUp.search.fill("hotel");
  // The sample data has them the other way round.
  await expect(popUp.dialog.getByRole("option")).toHaveText([/City Hotel/, /Sea View Hotel/]);
});

for (const { how, visits, leave, comeBack } of [
  {
    how: "Back",
    visits: ["Dashboard", "Planner"],
    leave: (page: Page) => page.goBack(),
    comeBack: (page: Page) => page.goForward(),
  },
  {
    how: "Forward",
    visits: ["Dashboard"],
    leave: (page: Page) => page.goForward(),
    comeBack: (page: Page) => page.goBack(),
  },
]) {
  test(`an open pop-up is gone after leaving with ${how} and coming back`, async ({ page }) => {
    await openPlanner(page);
    const views = page.getByRole("navigation", { name: "View" });
    for (const view of visits) {
      await views.getByRole("link", { name: view }).click();
      await expect(page).toHaveURL(`/${view.toLowerCase()}`);
    }
    if (how === "Forward") {
      await page.goBack();
      await expect(page).toHaveURL("/planner");
    }

    const popUp = await openAdd(page, DAY_2, AT_THE_END);
    await popUp.pick("Hampi");
    await popUp.name.fill("Changed");
    await leave(page);
    await expect(page).toHaveURL("/dashboard");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await comeBack(page);
    await expect(page).toHaveURL("/planner");
    await expect(dayPanel(page, DAY_2)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}

async function openEdit(page: Page, day: string, label: string) {
  const card = dayPanel(page, day).getByRole("button", { name: `Edit ${label}`, exact: true });
  await card.click();
  const dialog = page.getByRole("dialog", { name: "Edit place", exact: true });
  const name = dialog.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await expect(name).toHaveValue(label);
  return {
    card,
    dialog,
    name,
    note: dialog.getByRole("textbox", { name: "Note" }),
    save: dialog.getByRole("button", { name: "Save", exact: true }),
    remove: dialog.getByRole("button", { name: "Delete", exact: true }),
  };
}

type EditPopUp = Awaited<ReturnType<typeof openEdit>>;

test("a new name and note show on the card and survive a refresh", async ({ page }) => {
  await openPlanner(page);
  const popUp = await openEdit(page, DAY_2, "Spice Farm");
  await expect(popUp.note).toHaveValue("");
  await popUp.name.fill(" Spice garden ");
  await popUp.note.fill("Book the lunch");
  await popUp.save.click();

  const cards = dayPanel(page, DAY_2).getByRole("listitem");
  const expected = ["Old Goa Church", "Spice gardenBook the lunch"];
  await expect(cards).toHaveText(expected);
  await expectFocusedCard(page, cards.last(), expected[1]);

  await page.reload();
  await expect(cards).toHaveText(expected);
  const again = await openEdit(page, DAY_2, "Spice garden");
  await expect(again.note).toHaveValue("Book the lunch");
});

test("a card can be edited with only the keyboard", async ({ page }) => {
  await openPlanner(page);
  const cards = dayPanel(page, DAY_2).getByRole("listitem");
  await cards.first().getByRole("button", { name: "Edit Old Goa Church" }).press("Enter");
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Name" })).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.type(" at noon");
  await page.keyboard.press("Enter");
  await expectFocusedCard(page, cards.first(), "Old Goa Church at noon");
});

test("a renamed hotel is still the same place and that night's stay", async ({ page }) => {
  await openPlanner(page);
  const { name, save } = await openEdit(page, DAY_1, "Sea View Hotel");
  await name.fill("Our hotel");
  await save.click();
  await expect(dayPanel(page, DAY_1)).toContainText("Staying at Our hotel");
  // The next day's hint offers it by its new name.
  await expect(dayPanel(page, DAY_2).getByRole("button", { name: "Back to Our hotel" })).toBeVisible();
  expect((await savedTrip(page)).days[0].stops[3]).toEqual({
    id: "fake-sea-view-hotel",
    placeId: "fake-sea-view-hotel",
    label: "Our hotel",
    isLodging: true,
  });
});

test("a custom commute and a confirmed stay survive a rename", async ({ page }) => {
  const [day1, day2, ...others] = PLANNED_TRIP.days;
  const [church, farm] = day2.stops;
  const commutes: TripDoc["commutes"] = {
    [`${church.id}:${farm.id}`]: { mode: "DRIVE", customLabel: "Ferry", customMinutes: 40 },
  };
  const trip: TripDoc = {
    ...PLANNED_TRIP,
    days: [day1, { ...day2, stops: [church, { ...farm, stayConfirmed: true }] }, ...others],
    commutes,
  };
  await openPlanner(page, trip);
  await expect(dayPanel(page, DAY_2)).toContainText("Staying at Spice Farm");
  const { name, save } = await openEdit(page, DAY_2, "Spice Farm");
  await name.fill("Farm stay");
  await save.click();
  await expect(dayPanel(page, DAY_2)).toContainText("Staying at Farm stay");
  const saved = await savedTrip(page);
  expect(saved.commutes).toEqual(commutes);
  expect(saved.days[1].stops[1]).toEqual({ ...farm, label: "Farm stay", stayConfirmed: true });
});

test("clearing the note removes it", async ({ page }) => {
  await openPlanner(page);
  const { note, save } = await openEdit(page, DAY_5, "Garden table");
  await expect(note).toHaveValue("Dinner at Maria's");
  await note.fill("  ");
  await save.click();
  await expect(dayPanel(page, DAY_5).getByRole("listitem").last()).toHaveText("Garden table");
  expect((await savedTrip(page)).days[4].stops[1]).toEqual({
    id: "garden-table",
    label: "Garden table",
  });
});

test("a blank name is refused", async ({ page }) => {
  await openPlanner(page);
  const { dialog, name, save } = await openEdit(page, DAY_2, "Spice Farm");
  await name.fill("  ");
  await save.click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await expect(name).toBeFocused();
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("a card whose details fail can still be edited", async ({ page }) => {
  const stop = { id: "bridge", placeId: "fake-broken-bridge", label: "Broken Bridge" };
  await openPlanner(page, { ...SAVED_TRIP, days: [{ id: "d1", stops: [stop] }] });
  const { name, save } = await openEdit(page, DAY_1, "Broken Bridge");
  await name.fill("Old bridge");
  await save.click();
  await expect(dayPanel(page, DAY_1).getByRole("listitem")).toHaveText("Old bridge");
  expect((await savedTrip(page)).days[0].stops).toEqual([{ ...stop, label: "Old bridge" }]);
});

for (const { how, close } of [
  { how: "Escape", close: ({ dialog }: EditPopUp) => dialog.press("Escape") },
  {
    how: "Cancel",
    close: ({ dialog }: EditPopUp) => dialog.getByRole("button", { name: "Cancel" }).click(),
  },
]) {
  test(`leaving an edit with ${how} changes nothing`, async ({ page }) => {
    await openPlanner(page);
    const popUp = await openEdit(page, DAY_2, "Spice Farm");
    await popUp.name.fill("Changed");
    await popUp.note.fill("Changed");
    await close(popUp);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(popUp.card).toBeFocused();
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}

async function openDelete(page: Page, day: string, label: string) {
  const edit = await openEdit(page, day, label);
  await edit.remove.click();
  return { edit, ...(await confirmation(page, day, label)) };
}

async function confirmation(page: Page, day: string, label: string) {
  const dialog = page.getByRole("dialog", { name: `Delete ${label}?`, exact: true });
  await expect(dialog).toContainText(`This removes the card from ${day}.`);
  const keep = dialog.getByRole("button", { name: "Keep place", exact: true });
  await expect(keep).toBeFocused();
  return { dialog, keep, confirm: dialog.getByRole("button", { name: "Delete", exact: true }) };
}

type DeletePopUp = Awaited<ReturnType<typeof confirmation>>;

for (const { which, label, left, focused } of [
  { which: "first", label: "Goa Airport", left: ["Baga Beach", "Fort Aguada", "Sea View Hotel"], focused: 0 },
  { which: "middle", label: "Baga Beach", left: ["Goa Airport", "Fort Aguada", "Sea View Hotel"], focused: 1 },
  { which: "last", label: "Sea View Hotel", left: ["Goa Airport", "Baga Beach", "Fort Aguada"], focused: 2 },
]) {
  test(`deleting a day's ${which} card is saved and focuses the card beside it`, async ({ page }) => {
    await openPlanner(page);
    const { confirm } = await openDelete(page, DAY_1, label);
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
    await confirm.click();

    const cards = dayPanel(page, DAY_1).getByRole("listitem");
    await expect(cards).toHaveText(left);
    await expectFocusedCard(page, cards.nth(focused), left[focused]);

    await page.reload();
    await expect(cards).toHaveText(left);
    const [day1, ...others] = PLANNED_TRIP.days;
    const stops = day1.stops.filter((stop) => stop.label !== label);
    expect(await savedTrip(page)).toEqual({ ...PLANNED_TRIP, days: [{ ...day1, stops }, ...others] });
  });
}

test("deleting a day's only card focuses its Add a place button", async ({ page }) => {
  const trip: TripDoc = {
    ...SAVED_TRIP,
    startDate: undefined,
    days: [{ id: "d1", stops: [{ id: "garden", label: "Garden table" }] }],
  };
  await openPlanner(page, trip);
  const { confirm } = await openDelete(page, "Day 1", "Garden table");
  await confirm.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const day = dayPanel(page, "Day 1");
  await expect(day.getByRole("listitem")).toHaveCount(0);
  await expect(day.getByRole("button", { name: "Add a place", exact: true })).toBeFocused();
  expect((await savedTrip(page)).days[0].stops).toEqual([]);
});

test("a card can be deleted with only the keyboard", async ({ page }) => {
  await openPlanner(page);
  await dayPanel(page, DAY_2).getByRole("button", { name: "Edit Old Goa Church" }).press("Enter");
  const edit = page.getByRole("dialog", { name: "Edit place" });
  await expect(edit.getByRole("textbox", { name: "Name" })).toBeFocused();
  await page.keyboard.press("Tab"); // the note
  await page.keyboard.press("Tab");
  await expect(edit.getByRole("button", { name: "Delete" })).toBeFocused();
  await page.keyboard.press("Enter");
  const { confirm } = await confirmation(page, DAY_2, "Old Goa Church");
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");

  const cards = dayPanel(page, DAY_2).getByRole("listitem");
  await expect(cards).toHaveText(["Spice Farm"]);
  await expectFocusedCard(page, cards.first(), "Spice Farm");
});

test("deleting a day's hotel updates its stay, and a hotel added by the hint can be deleted", async ({
  page,
}) => {
  await openPlanner(page);
  const day2 = dayPanel(page, DAY_2);
  await day2.getByRole("button", { name: "Back to Sea View Hotel" }).click();
  await expect(day2).toContainText("Staying at Sea View Hotel");
  await (await openDelete(page, DAY_2, "Sea View Hotel")).confirm.click();
  await expect(day2).toContainText("Where are you staying?");
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);

  const day1 = dayPanel(page, DAY_1);
  await expect(day1).toContainText("Staying at Sea View Hotel");
  await (await openDelete(page, DAY_1, "Sea View Hotel")).confirm.click();
  await expect(day1).toContainText("Where are you staying?");
  await expect(day2.getByRole("button", { name: /^Back to/ })).toHaveCount(0);
});

const KEEP_PLACE = [
  { how: "Keep place", keepPlace: ({ keep }: DeletePopUp) => keep.click() },
  { how: "Escape", keepPlace: ({ dialog }: DeletePopUp) => dialog.press("Escape") },
  {
    how: "the close button",
    keepPlace: ({ dialog }: DeletePopUp) => dialog.getByRole("button", { name: "Close" }).click(),
  },
];

for (const { how, keepPlace } of KEEP_PLACE) {
  test(`keeping a place with ${how} changes nothing and keeps typed text`, async ({ page }) => {
    await openPlanner(page);
    const edit = await openEdit(page, DAY_2, "Spice Farm");
    await edit.name.fill("Changed");
    await edit.note.fill("Typed note");
    await edit.remove.click();
    // The saved name, not the typed one.
    const popUp = await confirmation(page, DAY_2, "Spice Farm");
    await keepPlace(popUp);

    await expect(popUp.dialog).toBeHidden();
    await expect(edit.dialog).toBeVisible();
    await expect(edit.remove).toBeFocused();
    await expect(edit.name).toHaveValue("Changed");
    await expect(edit.note).toHaveValue("Typed note");
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}

const deleteIcon = (page: Page, day: string, label: string) =>
  dayPanel(page, day).getByRole("button", { name: `Delete ${label}`, exact: true });

/** Playwright's own check counts a transparent element as visible. */
async function expectShown(icon: Locator, shown: boolean) {
  await expect
    .poll(() => icon.evaluate((element) => element.checkVisibility({ opacityProperty: true })))
    .toBe(shown);
}

async function openDeleteWithIcon(page: Page, day: string, label: string) {
  // Until the card is hovered, clicks in its corner go to the card.
  await dayPanel(page, day).getByRole("button", { name: `Edit ${label}`, exact: true }).hover();
  const icon = deleteIcon(page, day, label);
  await icon.click();
  const popUp = await confirmation(page, day, label);
  // Only the confirmation, without the edit pop-up under it.
  await expect(page.getByRole("dialog")).toHaveCount(1);
  return { icon, ...popUp };
}

// One with a photo and one without.
for (const { day, label } of [
  { day: DAY_1, label: "Goa Airport" },
  { day: DAY_5, label: "Garden table" },
]) {
  test(`the delete icon of ${label} shows in its corner on hover and keyboard focus`, async ({
    page,
  }) => {
    await openPlanner(page);
    const icon = deleteIcon(page, day, label);
    const card = dayPanel(page, day).getByRole("button", { name: `Edit ${label}`, exact: true });
    await expectShown(icon, false);

    await card.hover();
    await expectShown(icon, true);
    const [cardBox, iconBox] = [(await card.boundingBox())!, (await icon.boundingBox())!];
    expect(iconBox.y - cardBox.y).toBe(6);
    expect(cardBox.x + cardBox.width - (iconBox.x + iconBox.width)).toBe(6);
    await icon.hover();
    await expectShown(icon, true);
    await page.mouse.move(0, 0);
    await expectShown(icon, false);

    await card.press("Shift"); // Focuses the card, as if with the keyboard.
    await expectShown(icon, true);
    await page.keyboard.press("Tab");
    await expect(icon).toBeFocused();
    await expectShown(icon, true);
    await page.keyboard.press("Tab");
    await expectShown(icon, false);
  });
}

test("the rest of a card still opens the edit pop-up while its delete icon shows", async ({
  page,
}) => {
  await openPlanner(page);
  const card = dayPanel(page, DAY_2).getByRole("button", { name: "Edit Spice Farm" });
  await card.hover();
  await expectShown(deleteIcon(page, DAY_2, "Spice Farm"), true);
  await card.click();
  await expect(page.getByRole("dialog", { name: "Edit place" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
});

test("on a touch screen, a tap where the hidden delete icon is opens the edit pop-up", async ({
  browser,
}) => {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await context.newPage();
  await openPlanner(page);
  const icon = deleteIcon(page, DAY_2, "Old Goa Church");
  await icon.scrollIntoViewIfNeeded();
  await expectShown(icon, false);
  const box = (await icon.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("dialog", { name: "Edit place" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await context.close();
});

for (const { which, label, left, focused } of [
  { which: "first", label: "Old Goa Church", left: "Spice Farm", focused: "Edit Spice Farm" },
  { which: "last", label: "Spice Farm", left: "Old Goa Church", focused: "Edit Old Goa Church" },
]) {
  test(`deleting a day's ${which} card with its icon is saved and moves focus`, async ({ page }) => {
    await openPlanner(page);
    const { confirm } = await openDeleteWithIcon(page, DAY_2, label);
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
    await confirm.click();

    const cards = dayPanel(page, DAY_2).getByRole("listitem");
    await expect(cards).toHaveText([left]);
    await expectFocusedCard(page, cards.first(), left);
    await expect(cards.getByRole("button", { name: focused })).toBeFocused();

    await page.reload();
    await expect(cards).toHaveText([left]);
    const days = PLANNED_TRIP.days.map((day) => ({
      ...day,
      stops: day.stops.filter((stop) => stop.label !== label),
    }));
    expect(await savedTrip(page)).toEqual({ ...PLANNED_TRIP, days });
  });
}

test("cards can be deleted with their icons and only the keyboard, down to an empty day", async ({
  page,
}) => {
  await openPlanner(page);
  const day = dayPanel(page, DAY_2);
  await day.getByRole("button", { name: "Edit Old Goa Church" }).focus();
  for (const label of ["Old Goa Church", "Spice Farm"]) {
    await expect(day.getByRole("button", { name: `Edit ${label}` })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(deleteIcon(page, DAY_2, label)).toBeFocused();
    await page.keyboard.press("Enter");
    const { confirm } = await confirmation(page, DAY_2, label);
    await page.keyboard.press("Tab");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await expect(day.getByRole("listitem")).toHaveCount(0);
  await expect(day.getByRole("button", { name: "Add a place", exact: true })).toBeFocused();
  expect((await savedTrip(page)).days[1].stops).toEqual([]);
});

for (const { how, keepPlace } of KEEP_PLACE) {
  test(`keeping a place with ${how} after its delete icon changes nothing`, async ({ page }) => {
    await openPlanner(page);
    const popUp = await openDeleteWithIcon(page, DAY_2, "Spice Farm");
    await keepPlace(popUp);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(popUp.icon).toBeFocused();
    await expect(dayPanel(page, DAY_2).getByRole("listitem")).toHaveText([
      "Old Goa Church",
      "Spice Farm",
    ]);
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}

test("a place whose details fail can be added, edited and deleted", async ({ page }) => {
  await openPlanner(page);
  const cards = dayPanel(page, DAY_2).getByRole("listitem");
  const popUp = await openAdd(page, DAY_2, AT_THE_END);
  await popUp.pick("Broken Bridge");
  await popUp.addPlace.click();
  await expect(cards.last()).toHaveText("Broken Bridge");

  const edit = await openEdit(page, DAY_2, "Broken Bridge");
  await edit.name.fill("Old bridge");
  await edit.save.click();
  await expect(cards.last()).toHaveText("Old bridge");
  expect((await savedTrip(page)).days[1].stops[2]).toMatchObject({
    placeId: "fake-broken-bridge",
    label: "Old bridge",
  });

  await (await openDelete(page, DAY_2, "Old bridge")).confirm.click();
  await expect(cards).toHaveText(["Old Goa Church", "Spice Farm"]);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

/** Only presses keys, so it fails when the keyboard cannot reach the control. */
async function tabTo(page: Page, control: Locator, key: "Tab" | "Shift+Tab" = "Tab") {
  await expect(control).toBeVisible();
  for (let presses = 0; presses < 20; presses++) {
    if (await control.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(control).toBeFocused();
}

test("a trip can be built, edited and trimmed with only the keyboard", async ({ page }) => {
  await openPlanner(page, SAVED_TRIP);
  const day = dayPanel(page, DAY_1);
  const cards = day.getByRole("listitem");
  const dialog = page.getByRole("dialog");
  const inDay = (name: string) => day.getByRole("button", { name, exact: true });
  const inDialog = (name: string) => dialog.getByRole("button", { name, exact: true });
  const press = (key: string) => page.keyboard.press(key);

  async function pick(place: string) {
    await expect(dialog.getByRole("combobox")).toBeFocused();
    await page.keyboard.type(place);
    await expect(dialog.getByRole("option", { name: place })).toBeVisible();
    await press("Enter");
    await expect(dialog.getByRole("textbox", { name: "Name" })).toBeFocused();
    await expect(inDialog("Add place")).not.toHaveAttribute("aria-busy");
    await tabTo(page, inDialog("Add place"));
    await press("Enter");
  }

  await tabTo(page, inDay("Add a place"));
  await press("Enter");
  await pick("Sea View Hotel");
  await expectFocusedCard(page, cards.first(), "Sea View Hotel");
  await expect(day).toContainText("Staying at Sea View Hotel");

  await tabTo(page, inDay("Add a place before Sea View Hotel"), "Shift+Tab");
  await press("Enter");
  await pick("Baga Beach");
  await expect(cards).toHaveText(["Baga Beach", "Sea View Hotel"]);
  await expectFocusedCard(page, cards.first(), "Baga Beach");

  await tabTo(page, inDay(AT_THE_END));
  await press("Enter");
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await page.keyboard.type("Garden table");
  await tabTo(page, inDialog("Add your own card"));
  await press("Enter");
  await expect(dialog.getByRole("textbox", { name: "Name" })).toHaveValue("Garden table");
  await tabTo(page, inDialog("Add card"));
  await press("Enter");
  await expect(cards).toHaveText(["Baga Beach", "Sea View Hotel", "Garden table"]);
  await expectFocusedCard(page, cards.last(), "Garden table");
  await expect(day).toContainText("Where are you staying?");

  await press("Enter");
  await tabTo(page, dialog.getByRole("textbox", { name: "Note" }));
  await page.keyboard.type("Book ahead");
  await tabTo(page, inDialog("Save"));
  await press("Enter");
  await expectFocusedCard(page, cards.last(), "Garden tableBook ahead");

  await press("Enter");
  await tabTo(page, inDialog("Delete"));
  await press("Enter");
  const { confirm } = await confirmation(page, DAY_1, "Garden table");
  await tabTo(page, confirm);
  await press("Enter");
  await expect(cards).toHaveText(["Baga Beach", "Sea View Hotel"]);
  await expectFocusedCard(page, cards.last(), "Sea View Hotel");
  await expect(day).toContainText("Staying at Sea View Hotel");

  await page.reload();
  await expect(cards).toHaveText(["Baga Beach", "Sea View Hotel"]);
});

test("places can be added to and deleted from the last day of a 30-day trip", async ({ page }) => {
  const trip = longTrip();
  await openPlanner(page, trip);
  const lastDay = "Sunday 14 February";
  const cards = dayPanel(page, lastDay).getByRole("listitem");
  const popUp = await openAdd(page, lastDay, AT_THE_END);
  await popUp.pick("Hampi");
  expect(await horizontalOverflow(page)).toBe(0);
  await popUp.addPlace.click();
  await expect(cards).toHaveCount(11);
  await expectFocusedCard(page, cards.last(), "Hampi");
  expect(await horizontalOverflow(page)).toBe(0);

  const { confirm } = await openDelete(page, lastDay, "Hampi");
  await confirm.click();
  await expect(cards).toHaveCount(10);
  await expect(cards.last().getByRole("button", { name: /^Edit / })).toBeFocused();
  await expect(cards.last()).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBe(0);
  expect(await savedTrip(page)).toEqual(trip);
});
