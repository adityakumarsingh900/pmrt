import { expect, test } from "@playwright/test";
import {
  addMainFlowPlaces,
  centreOf,
  collectErrors,
  dragCard,
  expectPlanAfterMove,
  expectPlanBeforeMove,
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

  await addMainFlowPlaces(page, false);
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
