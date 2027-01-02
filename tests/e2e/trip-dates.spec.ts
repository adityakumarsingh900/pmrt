import { expect, test, type Page } from "@playwright/test";
import type { TripDoc } from "../../src/core/trip";
import {
  centreOf,
  collectErrors,
  expectDays,
  horizontalOverflow,
  longTrip,
  PLANNED_TRIP,
  SAVED_TRIP,
  savedTrip,
  store,
  TODAY,
} from "./helpers";

let errors: string[];

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await page.clock.setFixedTime(new Date(TODAY));
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const undoButton = (page: Page) =>
  page.getByRole("banner").getByRole("button", { name: "Undo", exact: true });
const datesButton = (page: Page) => page.getByRole("button", { name: /^Change dates and length: / });

async function openDates(page: Page, trip = SAVED_TRIP) {
  await store(page, JSON.stringify(trip));
  await page.goto("/planner");
  await datesButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Trip dates and length" });
  await expect(dialog).toBeVisible();
  return {
    dialog,
    date: dialog.getByLabel(/^Start date/),
    days: dialog.getByRole("textbox", { name: "Number of days" }),
    save: dialog.getByRole("button", { name: "Save" }),
    cancel: dialog.getByRole("button", { name: "Cancel" }),
  };
}

test("saving a new date and length changes the trip and closes the pop-up", async ({ page }) => {
  const { dialog, date, days, save } = await openDates(page);
  await expect(date).toHaveValue("2027-01-16");
  await expect(days).toHaveValue("5");

  await date.fill("2027-01-30");
  await days.fill("3");
  await expect(dialog.getByText("Saturday 30 January to Monday 1 February")).toBeVisible();
  expect(await savedTrip(page)).toEqual(SAVED_TRIP);
  await save.click();

  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(datesButton(page)).toHaveAccessibleName(
    "Change dates and length: 30 January to 1 February, 3 days",
  );
  await expectDays(page, ["Saturday 30 January", "Sunday 31 January", "Monday 1 February"]);
  expect(await savedTrip(page)).toEqual({
    ...SAVED_TRIP,
    startDate: "2027-01-30",
    days: SAVED_TRIP.days.slice(0, 3),
  });
});

test("the dashboard shows the dates and length as text", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await page.goto("/dashboard");
  const header = page.getByRole("banner");
  await expect(header.getByText("Goa, 16 to 20 January, 5 days", { exact: true })).toBeVisible();
  await expect(datesButton(page)).toHaveCount(0);
});

test("the view switch stays in place between the views", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await page.goto("/planner");
  await expect(datesButton(page)).toBeVisible();
  const views = page.getByRole("navigation", { name: "View" });
  const before = await views.boundingBox();
  expect(before).not.toBeNull();
  await views.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Goa and Hampi" })).toBeVisible();
  await expect(datesButton(page)).toHaveCount(0);
  expect(await views.boundingBox()).toEqual(before);
});

test("a long destination wraps in a narrow header", async ({ page, hasTouch }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const label = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, Wales";
  await store(page, JSON.stringify({ ...SAVED_TRIP, destination: { placeId: "fake-goa", label } }));
  await page.goto("/planner");
  await expect(datesButton(page)).toBeInViewport({ ratio: 1 });
  if (hasTouch) {
    const box = await datesButton(page).boundingBox();
    // Layout can be off by a tiny fraction.
    expect(box?.height).toBeGreaterThan(43.99);
  }
  expect(await horizontalOverflow(page)).toBe(0);
});

const MOVING = ["Palolem Beach", "Palm Hostel", "Stone Temple", "Garden table"];

/** Opens the step that asks about moving places. */
async function openMoveStep(page: Page, dayCount: string, trip = PLANNED_TRIP) {
  const fields = await openDates(page, trip);
  await fields.days.fill(dayCount);
  await fields.save.click();
  const step = page.getByRole("dialog", { name: /^Move \d+ places?\?$/ });
  await expect(step).toBeVisible();
  return {
    ...fields,
    step,
    move: step.getByRole("button", { name: "Move places" }),
    back: step.getByRole("button", { name: "Back" }),
  };
}

test("removing days with places asks first, then moves them to the new last day", async ({ page }) => {
  const { step, move } = await openMoveStep(page, "2");
  await expect(step).toHaveAccessibleName("Move 4 places?");
  const text = step.getByText(
    "These places are on days you're removing. They will move to the end of Sunday 17 January.",
    { exact: true },
  );
  await expect(text).toBeFocused();
  await expect(step.getByRole("listitem")).toHaveText(MOVING);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);

  await move.click();
  await expect(step).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  const [first, second, ...removed] = PLANNED_TRIP.days;
  expect(await savedTrip(page)).toEqual({
    ...PLANNED_TRIP,
    days: [first, { ...second, stops: [...second.stops, ...removed.flatMap((day) => day.stops)] }],
  });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(datesButton(page)).toHaveText("16 to 20 January, 5 days");
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("Back keeps what was entered and saves nothing", async ({ page }) => {
  const { dialog, date, days, save, cancel } = await openDates(page, PLANNED_TRIP);
  await date.fill("2027-01-30");
  await days.fill("2");
  await save.click();
  // The day has its new date.
  await expect(page.getByText(/will move to the end of Sunday 31 January\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();

  await expect(dialog).toBeVisible();
  await expect(days).toBeFocused();
  await expect(date).toHaveValue("2027-01-30");
  await expect(days).toHaveValue("2");
  await cancel.click();
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

for (const { step, ways } of [
  { step: "fields", ways: ["Cancel", "Escape", "Close"] },
  { step: "question", ways: ["Escape", "Close"] },
]) {
  for (const way of ways) {
    test(`${way} on the ${step} changes nothing`, async ({ page }) => {
      const { date, days, save } = await openDates(page, PLANNED_TRIP);
      await date.fill("2027-01-30");
      await days.fill("2");
      if (step === "question") {
        await save.click();
        await expect(page.getByRole("dialog", { name: "Move 4 places?" })).toBeVisible();
      }
      if (way === "Escape") await page.keyboard.press("Escape");
      else await page.getByRole("dialog").getByRole("button", { name: way, exact: true }).click();

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(datesButton(page)).toBeFocused();
      await expect(datesButton(page)).toHaveText("16 to 20 January, 5 days");
      expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
      await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
    });
  }
}

test("one place on a trip without dates", async ({ page }) => {
  const { days } = PLANNED_TRIP;
  const trip = {
    ...PLANNED_TRIP,
    startDate: undefined,
    days: [...days.slice(0, 4), { ...days[4], stops: days[4].stops.slice(0, 1) }],
  };
  const { step } = await openMoveStep(page, "4", trip);
  await expect(step).toHaveAccessibleName("Move 1 place?");
  await expect(
    step.getByText("This place is on a day you're removing. It will move to the end of Day 4."),
  ).toBeVisible();
});

for (const input of ["click", "tap"] as const) {
  test(`a double ${input} on Save leaves the question open`, async ({ page, hasTouch }) => {
    test.skip(input === "tap" && !hasTouch, "Needs a touch screen");
    const { days, save } = await openDates(page, PLANNED_TRIP);
    await days.fill("2");
    const at = await centreOf(save);
    if (input === "click") {
      await page.mouse.click(at.x, at.y);
      // The pop-up changes height, so the second click needs aiming to hit the new button.
      const move = await centreOf(page.getByRole("button", { name: "Move places" }));
      await page.mouse.move(move.x, move.y);
      await page.mouse.down({ clickCount: 2 });
      await page.mouse.up({ clickCount: 2 });
    } else {
      await page.touchscreen.tap(at.x, at.y);
      await page.touchscreen.tap(at.x, at.y);
    }
    const step = page.getByRole("dialog", { name: "Move 4 places?" });
    await expect(step).toBeVisible();
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}

test("the buttons stay in view below a long list of places", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const { step, move, back } = await openMoveStep(page, "1", longTrip());
  await expect(step.getByRole("listitem")).toHaveCount(290);
  await expect(move).toBeInViewport({ ratio: 1 });
  await expect(back).toBeInViewport({ ratio: 1 });
  await step.getByRole("listitem").last().scrollIntoViewIfNeeded();
  await expect(move).toBeInViewport({ ratio: 1 });
  expect(await horizontalOverflow(page)).toBe(0);
});

const dayPanel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const PLANNED_DAYS = [
  "Saturday 16 January",
  "Sunday 17 January",
  "Monday 18 January",
  "Tuesday 19 January",
  "Wednesday 20 January",
];
const NUMBERED_DAYS = ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"];
const UNDATED_TRIP: TripDoc = { ...PLANNED_TRIP, startDate: undefined };

test("added days are empty and go at the end, up to 30", async ({ page }) => {
  const { dialog, days, save } = await openDates(page, PLANNED_TRIP);
  await days.fill("29");
  const more = dialog.getByRole("button", { name: "One day more" });
  await more.click();
  await expect(days).toHaveValue("30");
  await expect(more).toBeDisabled();
  await save.click();

  await expect(datesButton(page)).toHaveText("16 January to 14 February, 30 days");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(30);
  const saved = await savedTrip(page);
  expect(saved.days).toHaveLength(30);
  expect(saved.days.slice(0, 5)).toEqual(PLANNED_TRIP.days);
  expect(saved.days.slice(5).flatMap((day) => day.stops)).toEqual([]);
  expect(new Set(saved.days.map((day) => day.id)).size).toBe(30);

  await undoButton(page).click();
  await expectDays(page, PLANNED_DAYS);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("removing only empty days asks nothing, and Undo brings them back", async ({ page }) => {
  const trip = { ...PLANNED_TRIP, days: PLANNED_TRIP.days.slice(0, 4) };
  const { days, save } = await openDates(page, trip);
  await days.fill("3");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectDays(page, PLANNED_DAYS.slice(0, 3));
  expect(await savedTrip(page)).toEqual({ ...trip, days: trip.days.slice(0, 3) });

  await undoButton(page).click();
  await expectDays(page, PLANNED_DAYS.slice(0, 4));
  expect(await savedTrip(page)).toEqual(trip);
});

for (const text of ["0", "31", ""]) {
  test(`"${text}" days shows an error and saves nothing`, async ({ page }) => {
    const { dialog, days, save, cancel } = await openDates(page, PLANNED_TRIP);
    await days.fill(text);
    await save.click();
    await expect(days).toBeFocused();
    await expect(days).toHaveAttribute("aria-invalid", "true");
    await expect(days).toHaveAccessibleDescription("Enter 1 to 30 days.");
    await expect(dialog.getByText("Enter 1 to 30 days.")).toBeVisible();

    await days.fill("6");
    await expect(dialog.getByText("Enter 1 to 30 days.")).toHaveCount(0);
    await cancel.click();
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
    await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
  });
}

test("the stays are right after moving places", async ({ page }) => {
  const { move } = await openMoveStep(page, "2");
  await expect(dayPanel(page, PLANNED_DAYS[1])).toContainText("Where are you staying?");
  await move.click();
  await expectDays(page, PLANNED_DAYS.slice(0, 2));
  await expect(dayPanel(page, PLANNED_DAYS[0])).toContainText("Staying at Sea View Hotel");
  await expect(dayPanel(page, PLANNED_DAYS[1])).toContainText("Trip ends");
  await expect(dayPanel(page, PLANNED_DAYS[1])).not.toContainText("Where are you staying?");
});

test("adding a start date suggests tomorrow and gives the days their dates", async ({ page }) => {
  const { dialog, date, save } = await openDates(page, UNDATED_TRIP);
  await expect(date).toHaveCount(0);
  await expect(dialog.getByText("Day 1 to Day 5, no dates yet")).toBeVisible();
  await dialog.getByRole("button", { name: "Add start date" }).click();
  await expect(date).toBeFocused();
  await expect(date).toHaveValue("2026-12-30");
  await expect(dialog.getByText("Wednesday 30 December to Sunday 3 January")).toBeVisible();
  await save.click();

  await expectDays(page, [
    "Wednesday 30 December",
    "Thursday 31 December",
    "Friday 1 January",
    "Saturday 2 January",
    "Sunday 3 January",
  ]);
  expect(await savedTrip(page)).toEqual({ ...PLANNED_TRIP, startDate: "2026-12-30" });

  await undoButton(page).click();
  await expectDays(page, NUMBERED_DAYS);
  expect(await savedTrip(page)).not.toHaveProperty("startDate");
});

test("changing only the length adds no date", async ({ page }) => {
  const { days, save } = await openDates(page, UNDATED_TRIP);
  await days.fill("6");
  await save.click();
  await expectDays(page, [...NUMBERED_DAYS, "Day 6"]);
  await expect(datesButton(page)).toHaveText("6 days");
  expect(await savedTrip(page)).not.toHaveProperty("startDate");
});

test("clearing the date brings back Day 1, Day 2, also after a refresh", async ({ page }) => {
  const { dialog, date, save } = await openDates(page, PLANNED_TRIP);
  await dialog.getByRole("button", { name: "Clear start date" }).click();
  await expect(date).toBeFocused();
  await expect(date).toHaveValue("");
  await save.click();
  await expectDays(page, NUMBERED_DAYS);
  await expect(datesButton(page)).toHaveText("5 days");
  const saved = await savedTrip(page);
  expect(saved).not.toHaveProperty("startDate");
  expect({ ...saved, startDate: PLANNED_TRIP.startDate }).toEqual(PLANNED_TRIP);

  await page.reload();
  await expectDays(page, NUMBERED_DAYS);
});

test("changing the date keeps the days, places and travel times", async ({ page }) => {
  const trip: TripDoc = {
    ...PLANNED_TRIP,
    commutes: {
      "fake-goa-airport:fake-baga-beach": { mode: "DRIVE", customLabel: "Ferry", customMinutes: 90 },
      "fake-baga-beach:fake-fort-aguada": { mode: "WALK" },
    },
  };
  const travelNames = async () => {
    const travel = page.getByRole("button", { name: /^Travel from / });
    await expect(travel.filter({ hasText: "Ferry" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: /^Travel from .*calculating$/ })).toHaveCount(0);
    return travel.evaluateAll((buttons) => buttons.map((button) => button.ariaLabel));
  };
  const { date, save } = await openDates(page, trip);
  const before = await travelNames();
  await date.fill("2027-01-30");
  await save.click();

  const newDays = [
    "Saturday 30 January",
    "Sunday 31 January",
    "Monday 1 February",
    "Tuesday 2 February",
    "Wednesday 3 February",
  ];
  await expectDays(page, newDays);
  expect(await travelNames()).toEqual(before);
  const changed = { ...trip, startDate: "2027-01-30" };
  expect(await savedTrip(page)).toEqual(changed);

  await page.reload();
  await expectDays(page, newDays);
  expect(await travelNames()).toEqual(before);
  expect(await savedTrip(page)).toEqual(changed);
});

test("one Undo restores the date and the length", async ({ page }) => {
  const { date, days, save } = await openDates(page, PLANNED_TRIP);
  await date.fill("2027-01-30");
  await days.fill("6");
  await save.click();
  await expect(datesButton(page)).toHaveText("30 January to 4 February, 6 days");

  await undoButton(page).click();
  await expectDays(page, PLANNED_DAYS);
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
});

test("a new date in the past is refused, and today is not", async ({ page }) => {
  const { dialog, date, save } = await openDates(page);
  await date.fill("2026-12-28");
  await expect(dialog.getByText("Choose today or a later date.")).toHaveCount(0);
  await save.click();
  await expect(date).toBeFocused();
  await expect(date).toHaveAttribute("aria-invalid", "true");
  await expect(date).toHaveAccessibleDescription("Choose today or a later date.");
  await expect(dialog.getByText("Choose today or a later date.")).toBeVisible();
  expect(await savedTrip(page)).toEqual(SAVED_TRIP);

  await date.fill("2026-12-29");
  await expect(dialog.getByText("Choose today or a later date.")).toHaveCount(0);
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(await savedTrip(page)).toEqual({ ...SAVED_TRIP, startDate: "2026-12-29" });
});

test("a trip that has started keeps its date when the length changes", async ({ page }) => {
  const trip = { ...PLANNED_TRIP, startDate: "2026-12-27" };
  const { dialog, date, days, save } = await openDates(page, trip);
  // Another date in the past is still wrong.
  await date.fill("2026-12-28");
  await save.click();
  await expect(date).toBeFocused();
  await expect(dialog.getByText("Choose today or a later date.")).toBeVisible();

  await date.fill("2026-12-27");
  await days.fill("6");
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toHaveText("27 December to 1 January, 6 days");
  const saved = await savedTrip(page);
  expect(saved.startDate).toBe("2026-12-27");
  expect(saved.days).toHaveLength(6);
});

test("Save without changes adds no undo step", async ({ page }) => {
  const { dialog, save } = await openDates(page, PLANNED_TRIP);
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(undoButton(page)).toHaveAttribute("aria-disabled", "true");
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

test("Enter in the number of days saves", async ({ page }) => {
  const { dialog, days } = await openDates(page);
  await days.fill("6");
  await days.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(datesButton(page)).toHaveText("16 to 21 January, 6 days");
});

// The dashboard shares the header with the planner, and Home does not.
for (const { from, link } of [
  { from: "/dashboard", link: "Planner" },
  { from: "/", link: /^Continue planning/ },
]) {
  test(`the pop-up is closed after going back to ${from} and forward`, async ({ page }) => {
    await store(page, JSON.stringify(PLANNED_TRIP));
    await page.goto(from);
    await page.getByRole("link", { name: link }).click();
    const dialog = page.getByRole("dialog");
    for (const question of [false, true]) {
      await datesButton(page).click();
      await expect(dialog).toBeVisible();
      if (question) {
        await dialog.getByRole("textbox", { name: "Number of days" }).fill("2");
        await dialog.getByRole("button", { name: "Save" }).click();
        await expect(dialog).toHaveAccessibleName("Move 4 places?");
      }
      await page.goBack();
      await expect(page).toHaveURL(from);
      await expect(dialog).toHaveCount(0);
      await page.goForward();
      await expect(page).toHaveURL("/planner");
      await expect(datesButton(page)).toBeVisible();
      await expect(dialog).toHaveCount(0);
    }
    expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
  });
}
