import { expect, test, type Page } from "@playwright/test";
import {
  addMainFlowPlaces,
  collectErrors,
  MAIN_FLOW_DAYS,
  MAIN_FLOW_PLACES,
  moveHotelToDay2,
  openHome,
} from "./helpers";

const section = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "View" }).getByRole("link", { name });

type Expected = {
  /** The names of each day's stops. */
  stops: string[][];
  days: { travel?: string; stay: string }[];
  stays: string;
  totalTravel: string;
  nights: string[];
  stayCards: string[];
  needsALook: string[];
};

const BEFORE: Expected = {
  stops: MAIN_FLOW_PLACES,
  days: [
    { travel: "20 min travel", stay: "Staying at Sea View Hotel" },
    { travel: "1 hr 50 min travel", stay: "Staying at Palm Hostel" },
    { stay: "Trip ends" },
  ],
  stays: "2",
  totalTravel: "2 hr 10 min",
  nights: [
    "Sea View Hotel, 30 to 31 December, 1 night",
    "Palm Hostel, 31 December to 1 January, 1 night",
  ],
  stayCards: ["Sea View Hotel", "Palm Hostel"],
  needsALook: [],
};

/** With Sea View Hotel moved from the end of day 1 to the start of day 2. */
const AFTER: Expected = {
  stops: [
    ["Baga Beach", "Fort Aguada"],
    ["Sea View Hotel", "Old Goa Church", "Palm Hostel"],
    [],
  ],
  days: [
    { travel: "11 min travel", stay: "No hotel yet" },
    { travel: "1 hr 59 min travel", stay: "Staying at Palm Hostel" },
    { stay: "Trip ends" },
  ],
  stays: "1",
  totalTravel: "2 hr 10 min",
  nights: [
    "No hotel, 30 to 31 December, 1 night",
    "Palm Hostel, 31 December to 1 January, 1 night",
  ],
  stayCards: ["Palm Hostel"],
  needsALook: [`No hotel Night of ${MAIN_FLOW_DAYS[0]}`],
};

async function expectDashboard(page: Page, expected: Expected) {
  const journey = section(page, "Day by day");
  await expect(journey.getByRole("heading", { name: "Day by day", exact: true })).toBeVisible();
  // Read once, for all days together. A check that retries would hide a late update.
  const stops = await journey
    .getByRole("region")
    .evaluateAll((days) =>
      days.map((day) =>
        [...day.querySelectorAll("li p.font-semibold")].map((name) => name.textContent),
      ),
    );
  expect(stops).toEqual(expected.stops);

  // Travel times can still be loading, so these checks retry.
  const values = section(page, "Trip totals").getByRole("definition");
  await expect(values).toHaveText([
    "3 days",
    "2 nights",
    expected.stays,
    "5",
    expected.totalTravel,
    "Between all places",
  ]);
  for (const [index, { travel, stay }] of expected.days.entries()) {
    const day = journey.getByRole("region", { name: MAIN_FLOW_DAYS[index], exact: true });
    await expect(day).toContainText(stay);
    if (travel) await expect(day.getByText(travel, { exact: true })).toBeVisible();
  }
  const stays = section(page, "Stays");
  await expect(
    stays.getByRole("list", { name: "Nights", exact: true }).locator(".sr-only"),
  ).toHaveText(expected.nights);
  await expect(stays.getByRole("heading", { level: 3 })).toHaveText(expected.stayCards);
  // The strip waits for every travel time, and the total above has shown that they are there.
  const needsALook = section(page, "Needs a look").getByRole("link");
  await expect(needsALook).toHaveCount(expected.needsALook.length);
  for (const [index, name] of expected.needsALook.entries()) {
    await expect(needsALook.nth(index)).toHaveAccessibleName(name);
  }
}

test("a trip from Home shows on the dashboard, and follows a move, Undo and a refresh", async ({
  page,
  isMobile,
}) => {
  // Both days of the drag are in view, and away from the edges where a drag scrolls.
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 1300 });
  const errors = collectErrors(page);
  const home = await openHome(page);
  await home.card("Goa").click();
  await home.submit.click();
  await expect(page).toHaveURL("/planner");
  await addMainFlowPlaces(page, isMobile);

  await view(page, "Dashboard").click();
  await expectDashboard(page, BEFORE);

  await view(page, "Planner").click();
  await moveHotelToDay2(page, MAIN_FLOW_DAYS[1]);
  await view(page, "Dashboard").click();
  await expectDashboard(page, AFTER);

  await view(page, "Planner").click();
  await page.getByRole("banner").getByRole("button", { name: "Undo", exact: true }).click();
  await view(page, "Dashboard").click();
  await expectDashboard(page, BEFORE);

  await page.reload();
  await expectDashboard(page, BEFORE);

  await page.evaluate(() => {
    Object.assign(window, { printCount: 0 });
    window.print = () => {
      Object.assign(window, { printCount: Number(Reflect.get(window, "printCount")) + 1 });
    };
  });
  const printCount = () => page.evaluate(() => Reflect.get(window, "printCount"));
  await page.getByRole("button", { name: "Print / PDF", exact: true }).click();
  await expect.poll(printCount).toBe(1);
  expect(errors).toEqual([]);
});
