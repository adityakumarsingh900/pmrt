import { describe, expect, test } from "vitest";
import { dayPace } from "./pace";

function travel(minutes: number) {
  return { minutes, loading: false, missing: 0 };
}

describe("dayPace", () => {
  test.each([
    [120, "easy"],
    [121, "balanced"],
    [300, "balanced"],
    [301, "packed"],
  ])("1 stop and %i minutes is %s", (minutes, pace) => {
    expect(dayPace(travel(minutes), 1)).toBe(pace);
  });

  test.each([
    [3, "easy"],
    [4, "balanced"],
    [6, "balanced"],
    [7, "packed"],
  ])("%i stops and no travel is %s", (stopCount, pace) => {
    expect(dayPace(travel(0), stopCount)).toBe(pace);
  });

  test.each([false, true])("a day without stops has no pace when loading is %s", (loading) => {
    expect(dayPace({ ...travel(0), loading }, 0)).toBeNull();
  });

  test("waits for loading legs, even with too many stops", () => {
    expect(dayPace({ ...travel(0), loading: true }, 7)).toBe("loading");
  });

  test.each([
    [120, "easy"],
    [301, "packed"],
  ])("legs without a time leave %i known minutes to decide", (minutes, pace) => {
    expect(dayPace({ ...travel(minutes), missing: 2 }, 3)).toBe(pace);
  });
});
