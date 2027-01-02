import { describe, expect, test } from "vitest";
import { confirmStay } from "./edit-stops";
import { countStays, stayBlocks } from "./stay-blocks";
import { tripStays } from "./stays";
import type { Stop, TripDoc } from "./trip";

function tripWith(days: Stop[][]): TripDoc {
  return {
    version: 1,
    title: "Trip to Goa",
    destination: { placeId: "place-goa", label: "Goa" },
    days: days.map((stops, index) => ({ id: `day-${index + 1}`, stops })),
    commutes: {},
    checklist: [],
    notes: "",
  };
}

function blocksOf(days: Stop[][]) {
  return stayBlocks(tripStays(tripWith(days)));
}

function hotel(id: string, placeId: string): Stop {
  return { id, placeId, label: `Hotel ${id}`, isLodging: true };
}

const hotelA = hotel("a", "place-a");
const hotelAAgain = hotel("a-again", "place-a");
const hotelB = hotel("b", "place-b");
const cafe: Stop = { id: "cafe", placeId: "place-cafe", label: "Cafe" };
const friend: Stop = { id: "friend", label: "Friend's house", stayConfirmed: true };
const otherFriend: Stop = { ...friend, id: "other-friend" };

describe("stayBlocks", () => {
  test("merges two nights at one hotel through different stops, and keeps the first stop", () => {
    expect(blocksOf([[hotelB], [hotelA], [cafe, hotelAAgain], []])[1]).toEqual({
      kind: "stay",
      stop: hotelA,
      fromDay: 1,
      toDay: 3,
      nights: 2,
    });
  });

  test.each([
    ["a hotel", hotelA],
    ["a confirmed custom card", friend],
  ])("an empty day extends %s", (_name, stop) => {
    expect(blocksOf([[stop], [], []])).toEqual([{ kind: "stay", stop, fromDay: 0, toDay: 2, nights: 2 }]);
  });

  test("returning to a hotel after another one is a separate block", () => {
    expect(blocksOf([[hotelA], [hotelB], [hotelAAgain], []])).toMatchObject([
      { kind: "stay", stop: hotelA, fromDay: 0, toDay: 1, nights: 1 },
      { kind: "stay", stop: hotelB, fromDay: 1, toDay: 2, nights: 1 },
      { kind: "stay", stop: hotelAAgain, fromDay: 2, toDay: 3, nights: 1 },
    ]);
  });

  test("custom cards with the same label are different stays", () => {
    expect(blocksOf([[friend], [otherFriend], []])).toMatchObject([{ stop: friend }, { stop: otherFriend }]);
  });

  test("a place and a custom card are different stays, even when the ids are equal", () => {
    const custom: Stop = { ...friend, id: "place-a" };

    expect(blocksOf([[hotelA], [custom], []])).toMatchObject([{ stop: hotelA }, { stop: custom }]);
  });

  test("an unresolved stop and the empty day after it are one gap until the stay is confirmed", () => {
    const trip = tripWith([[cafe], [], []]);

    expect(stayBlocks(tripStays(trip))).toEqual([{ kind: "gap", fromDay: 0, toDay: 2, nights: 2 }]);
    expect(stayBlocks(tripStays(confirmStay(trip, "cafe")))).toEqual([
      { kind: "stay", stop: { ...cafe, stayConfirmed: true }, fromDay: 0, toDay: 2, nights: 2 },
    ]);
  });

  test("empty first days and then an unresolved stop are one gap", () => {
    expect(blocksOf([[], [], [cafe], []])).toEqual([{ kind: "gap", fromDay: 0, toDay: 3, nights: 3 }]);
  });

  test("a gap ends a stay, even with the same hotel on both sides", () => {
    expect(blocksOf([[hotelA], [cafe], [hotelAAgain], []])).toMatchObject([
      { kind: "stay", stop: hotelA, nights: 1 },
      { kind: "gap", fromDay: 1, toDay: 2, nights: 1 },
      { kind: "stay", stop: hotelAAgain, nights: 1 },
    ]);
  });

  test("next is the block straight after a stay, and is absent on the last one", () => {
    const blocks = blocksOf([[hotelA], [], [hotelB], [cafe], [hotelAAgain], []]);

    expect(blocks.map((block) => (block.kind === "stay" ? block.next : "not a stay"))).toEqual([
      { kind: "stay", stop: hotelB },
      { kind: "gap" },
      "not a stay",
      undefined,
    ]);
    expect(blocks.at(-1)).not.toHaveProperty("next");
  });

  test("a one-day trip has no blocks, even when its only stop is a hotel", () => {
    expect(blocksOf([[hotelA]])).toEqual([]);
  });

  test("a trip without stops is one gap over all its nights", () => {
    expect(blocksOf([[], [], [], []])).toEqual([{ kind: "gap", fromDay: 0, toDay: 3, nights: 3 }]);
  });
});

describe("countStays", () => {
  test.each<[string, Stop[][], number]>([
    ["counts a hotel once when the trip returns to it", [[hotelA], [hotelB], [hotelAAgain], []], 2],
    ["counts a hotel once across a gap", [[hotelA], [cafe], [hotelAAgain], []], 1],
    ["counts custom cards with the same label separately", [[friend], [otherFriend], []], 2],
    ["does not count gaps", [[cafe], [], []], 0],
    ["is 0 for a one-day trip", [[hotelA]], 0],
  ])("%s", (_name, days, count) => {
    expect(countStays(blocksOf(days))).toBe(count);
  });
});
