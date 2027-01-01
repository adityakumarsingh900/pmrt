import { expect, test } from "@playwright/test";
import {
  centreOf,
  collectErrors,
  dragCard,
  expectPlanAfterMove,
  expectPlanBeforeMove,
  MAIN_FLOW_DAYS,
  MAIN_FLOW_PLACES,
  openHome,
  placeCards,
  savedTrip,
} from "./helpers";

// Both days of the drag are in view, and away from the edges where a drag scrolls.
test.use({ viewport: { width: 1440, height: 1300 } });

test("a trip from Home keeps its places, travel and stays after a drag and a refresh", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const home = await openHome(page);
  await home.card("Goa").click();
  await home.submit.click();
  await expect(page).toHaveURL("/planner");

  const dialog = page.getByRole("dialog");
  for (const [index, places] of MAIN_FLOW_PLACES.entries()) {
    const day = page.getByRole("region", { name: MAIN_FLOW_DAYS[index], exact: true });
    for (const [position, place] of places.entries()) {
      const add = position === 0 ? "Add a place" : "Add a place at the end";
      await day.getByRole("button", { name: add, exact: true }).click();
      await dialog.getByRole("combobox").fill(place);
      await dialog.getByRole("option", { name: place }).first().click();
      await dialog.getByRole("button", { name: "Add place", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(placeCards(day)).toHaveText(places.slice(0, position + 1));
    }
  }
  await expectPlanBeforeMove(page);

  const hotel = placeCards(page).filter({
    has: page.getByRole("button", { name: "Edit Sea View Hotel" }),
  });
  const gap = page.getByRole("button", { name: "Add a place before Old Goa Church" });
  await dragCard(page, hotel, await centreOf(gap));
  await expectPlanAfterMove(page);

  const moved = await savedTrip(page);
  await page.reload();
  await expectPlanAfterMove(page);
  expect(await savedTrip(page)).toEqual(moved);
  expect(errors).toEqual([]);
});
