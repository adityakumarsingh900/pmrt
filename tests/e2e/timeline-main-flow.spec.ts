import { expect, test } from "@playwright/test";
import {
  collectErrors,
  expectPlanAfterMove,
  expectPlanBeforeMove,
  MAIN_FLOW_DAYS,
  MAIN_FLOW_PLACES,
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

  const dialog = page.getByRole("dialog");
  for (const [index, places] of MAIN_FLOW_PLACES.entries()) {
    for (const place of places) {
      await page
        .getByRole("button", { name: `Add stop to ${MAIN_FLOW_DAYS[index]}`, exact: true })
        .tap();
      await dialog.getByRole("combobox").fill(place);
      await dialog.getByRole("option", { name: place }).first().tap();
      await dialog.getByRole("button", { name: "Add place", exact: true }).tap();
      await expect(page.getByRole("button", { name: `Edit ${place}`, exact: true })).toBeFocused();
    }
  }
  await expectPlanBeforeMove(page);

  await page.getByRole("button", { name: "Move down Sea View Hotel", exact: true }).tap();
  await expectPlanAfterMove(page);

  const moved = await savedTrip(page);
  await page.reload();
  await expectPlanAfterMove(page);
  expect(await savedTrip(page)).toEqual(moved);
  expect(errors).toEqual([]);
});
