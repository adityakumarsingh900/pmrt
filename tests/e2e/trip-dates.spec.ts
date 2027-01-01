import { expect, test, type Page } from "@playwright/test";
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

test("Cancel changes nothing", async ({ page }) => {
  const { dialog, date, days, cancel } = await openDates(page);
  await date.fill("2027-01-30");
  await days.fill("3");
  await cancel.click();

  await expect(dialog).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  await expect(datesButton(page)).toHaveText("16 to 20 January, 5 days");
  expect(await savedTrip(page)).toEqual(SAVED_TRIP);
});

test("the dashboard shows the dates and length as text", async ({ page }) => {
  await store(page, JSON.stringify(SAVED_TRIP));
  await page.goto("/dashboard");
  const header = page.getByRole("banner");
  await expect(header.getByText("Goa, 16 to 20 January, 5 days", { exact: true })).toBeVisible();
  await expect(datesButton(page)).toHaveCount(0);
});

test("a long destination wraps in a narrow header", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const label = "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch, Wales";
  await store(page, JSON.stringify({ ...SAVED_TRIP, destination: { placeId: "fake-goa", label } }));
  await page.goto("/planner");
  await expect(datesButton(page)).toBeInViewport({ ratio: 1 });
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

test("Escape on the question closes the pop-up and saves nothing", async ({ page }) => {
  const { step } = await openMoveStep(page, "2");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(step).toHaveCount(0);
  await expect(datesButton(page)).toBeFocused();
  expect(await savedTrip(page)).toEqual(PLANNED_TRIP);
});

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
