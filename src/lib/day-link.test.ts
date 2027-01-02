import { describe, expect, it } from "vitest";
import { dayElementId, dayHref, dayIdFromHash } from "./day-link";

describe("dayHref", () => {
  it("opens the planner at the day", () => {
    expect(dayHref("abc")).toBe("/planner#day-abc");
  });

  it("ends with the id of the day's heading", () => {
    expect(dayHref("abc")).toBe(`/planner#${dayElementId("abc")}`);
  });

  it("encodes the id", () => {
    expect(dayHref("a b%c")).toBe("/planner#day-a%20b%25c");
  });
});

describe("dayIdFromHash", () => {
  it.each(["abc", "day 1", "100%", "50%25", "a#b", "día"])("reads the id %j from its link", (dayId) => {
    expect(dayIdFromHash(new URL(dayHref(dayId), "http://localhost").hash)).toBe(dayId);
  });

  it.each(["", "#", "#day-", "#stop-abc", "day-abc", "#day-%", "#day-%E0%A4%A"])("ignores %j", (hash) => {
    expect(dayIdFromHash(hash)).toBeUndefined();
  });
});
