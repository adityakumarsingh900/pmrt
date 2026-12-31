import { beforeEach, expect, test, vi } from "vitest";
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
  store.getState().request("beach");
  expect(store.getState().places).toEqual({});

  calls[0].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("shares one lookup between requests made while it loads", async () => {
  const store = newStore();
  store.getState().request("beach");
  store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach"]);

  calls[0].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("does not look up a stored place again", async () => {
  const store = newStore();
  store.getState().request("beach");
  calls[0].resolve(beach);
  await settle();

  store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach"]);
});

test("keeps the result of each place, whichever finishes first", async () => {
  const store = newStore();
  store.getState().request("beach");
  store.getState().request("fort");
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
  store.getState().request("beach");
  calls[0].reject(new Error("Lookup failed"));
  await settle();
  expect(store.getState().places).toEqual({});
  expect(onChange).not.toHaveBeenCalled();
  expect(requestedIds()).toEqual(["beach"]);

  store.getState().request("beach");
  expect(requestedIds()).toEqual(["beach", "beach"]);
  calls[1].resolve(beach);
  await settle();
  expect(store.getState().places).toEqual({ beach });
});

test("a failing place does not affect another", async () => {
  const store = newStore();
  store.getState().request("beach");
  store.getState().request("fort");
  calls[0].reject(new Error("Lookup failed"));
  calls[1].resolve(fort);
  await settle();
  expect(store.getState().places).toEqual({ fort });
});
