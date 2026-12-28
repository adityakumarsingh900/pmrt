import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { useLoadTrip, useTripStore } from "./use-trip-store";

function LoadStatus() {
  useLoadTrip();
  return createElement("p", null, useTripStore((state) => state.loadStatus));
}

test("renders as pending on the server, where there is no window", () => {
  expect(typeof window).toBe("undefined");
  expect(renderToString(createElement(LoadStatus))).toBe("<p>pending</p>");
});
