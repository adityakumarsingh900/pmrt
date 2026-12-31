import { beforeEach, describe, expect, test, vi } from "vitest";
import type { PlaceDetails } from "@/providers/types";
import { createPlaceStore } from "./place-store";

const beach = placeDetails("beach");
const fort = placeDetails("fort");

function placeDetails(placeId: string): PlaceDetails {
  return { placeId, label: placeId, address: "Goa", isLodging: false, location: { lat: 15, lng: 73 } };
}

/** One entry per provider call, in order, so each test decides when and how a call finishes. */
let calls: (PromiseWithResolvers<PlaceDetails> & { placeId: string })[];

function newStore() {
  return createPlaceStore({
    search: () => Promise.resolve([]),
    getPlace(placeId) {
      const call = { placeId, ...Promise.withResolvers<PlaceDetails>() };
      calls.push(call);
      return call.promise;
    },
  });
}

/** Lets the store handle a finished call. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const requestedIds = () => calls.map((call) => call.placeId);

beforeEach(() => {
  calls = [];
});

test("stores the details after a successful request", async () => {
  const store = newStore();
  void store.getState().request("beach");
  expect(store.getState().places).toEqual({});

  calls[0].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("shares one lookup between requests made while it loads", async () => {
  const store = newStore();
  void store.getState().request("beach");
  void store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach"]);

  calls[0].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("does not look up a stored place again", async () => {
  const store = newStore();
  void store.getState().request("beach");
  calls[0].resolve(beach);
  await settle();

  void store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach"]);
});

test("keeps the result of each place, whichever finishes first", async () => {
  const store = newStore();
  void store.getState().request("beach");
  void store.getState().request("fort");
  expect(requestedIds()).toEqual(["beach", "fort"]);

  calls[1].resolve(fort);
  await settle();
  expect(store.getState().places).toEqual({ fort });

  calls[0].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach, fort });
});

test("stores nothing after a failure, and the next request tries again", async () => {
  const store = newStore();
  const onChange = vi.fn();
  store.subscribe(onChange);
  void store.getState().request("beach");
  calls[0].reject(new Error("Lookup failed"));
  await settle();
  expect(store.getState().places).toEqual({});
  expect(onChange).not.toHaveBeenCalled();
  expect(requestedIds()).toEqual(["beach"]);

  void store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach", "beach"]);
  calls[1].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("a failing place does not affect another", async () => {
  const store = newStore();
  void store.getState().request("beach");
  void store.getState().request("fort");
  calls[0].reject(new Error("Lookup failed"));
  calls[1].resolve(fort);
  await settle();
  expect(store.getState().places).toEqual({ fort });
});

describe("the promise from request", () => {
  test("gives the details to every call made during one lookup", async () => {
    const store = newStore();
    const requests = [store.getState().request("beach"), store.getState().request("beach")];
    expect(requestedIds()).toEqual(["beach"]);

    calls[0].resolve(beach);
    expect(await Promise.all(requests)).toEqual([beach, beach]);
  });

  test("resolves at once for a stored place", async () => {
    const store = newStore();
    const first = store.getState().request("beach");
    calls[0].resolve(beach);
    await first;

    expect(await store.getState().request("beach")).toEqual(beach);
    expect(requestedIds()).toEqual(["beach"]);
  });

  test("gives undefined after a failure, and the next call tries again", async () => {
    const store = newStore();
    const failed = store.getState().request("beach");
    calls[0].reject(new Error("Lookup failed"));
    expect(await failed).toBeUndefined();

    const retry = store.getState().request("beach");
    expect(requestedIds()).toEqual(["beach", "beach"]);
    calls[1].resolve(beach);
    expect(await retry).toEqual(beach);
  });
});
