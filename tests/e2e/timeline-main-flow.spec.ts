import { expect, test } from "@playwright/test";
import {
  addMainFlowPlaces,
  collectErrors,
  expectPlanAfterMove,
  expectPlanBeforeMove,
  openHome,
  savedTrip,
} from "./helpers";

test("a trip from Home keeps its places, travel and stays after Move down and a refresh", async ({
  page,
}) => {
  const errors = collectErrors(page);
  const home = await openHome(page);
  await home.card("Goa").tap();
  await home.submit.tap();
  await expect(page).toHaveURL("/planner");

  await addMainFlowPlaces(page, true);
  await expectPlanBeforeMove(page);

  await page.getByRole("button", { name: "Move down Sea View Hotel", exact: true }).tap();
  await expectPlanAfterMove(page);

  const moved = await savedTrip(page);
  await page.reload();
  await expectPlanAfterMove(page);
  expect(await savedTrip(page)).toEqual(moved);
  expect(errors).toEqual([]);
});
