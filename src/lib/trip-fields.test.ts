import { describe, expect, it } from "vitest";
import { parseDayCount } from "./trip-fields";

describe("parseDayCount", () => {
  it.each([
    ["1", 1],
    ["30", 30],
    [" 5 ", 5],
  ])("reads %j as %i", (text, expected) => {
    expect(parseDayCount(text)).toBe(expected);
  });

  it.each(["", "  ", "0", "31", "1.5", "-2", "abc"])("rejects %j", (text) => {
    expect(parseDayCount(text)).toBeUndefined();
  });
});
