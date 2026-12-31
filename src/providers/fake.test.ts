import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RouteRequest } from "@/core/legs";
import { FAKE_DELAY_MS, FAKE_SLOW_DELAY_MS, fakePlaceProvider, fakeRouteProvider } from "./fake";
import { FAILING_PLACE_ID, FAKE_PLACES, NO_ROUTE_PLACE_ID, SLOW_PLACE_ID } from "./fake-places";

const HOTEL = "fake-sea-view-hotel";
const BEACH = "fake-baga-beach";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Runs a request that is expected to succeed after the normal delay. */
async function finish<T>(request: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(FAKE_DELAY_MS);
  return request;
}

/** Checks that a request is still waiting just before `ms`, and has settled at `ms`. */
async function expectToTake(request: Promise<unknown>, ms: number) {
  const onSettled = vi.fn();
  request.then(onSettled, onSettled);
  await vi.advanceTimersByTimeAsync(ms - 1);
  expect(onSettled).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(onSettled).toHaveBeenCalledOnce();
}

function getRoute(fromPlaceId: string, toPlaceId: string, mode: RouteRequest["mode"] = "DRIVE") {
  return fakeRouteProvider.getRoute({ fromPlaceId, toPlaceId, mode });
}

describe("fake places", () => {
  test("have unique ids", () => {
    const ids = FAKE_PLACES.map(({ placeId }) => placeId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("fakePlaceProvider.search", () => {
  test("matches the label and ignores case and outer spaces", async () => {
    expect(await finish(fakePlaceProvider.search("  bAGa beach "))).toEqual([
      { placeId: BEACH, label: "Baga Beach", address: "Baga, Goa, India" },
    ]);
  });

  test("matches the address", async () => {
    const results = await finish(fakePlaceProvider.search("calangute"));
    expect(results.map(({ placeId }) => placeId)).toEqual([HOTEL]);
  });

  test.each(["", "   ", "nowhere at all"])("returns nothing for %j", async (query) => {
    expect(await finish(fakePlaceProvider.search(query))).toEqual([]);
  });

  test("puts places near `nearPlaceId` first and still includes far ones", async () => {
    const plain = await finish(fakePlaceProvider.search("india"));
    const nearHampi = await finish(fakePlaceProvider.search("india", { nearPlaceId: "fake-hampi" }));
    const ids = nearHampi.map(({ placeId }) => placeId);

    expect(ids.slice(0, 3)).toEqual(["fake-hampi", "fake-river-guesthouse", "fake-stone-temple"]);
    expect(ids).toContain("fake-bengaluru");
    expect(ids.toSorted()).toEqual(plain.map(({ placeId }) => placeId).toSorted());
  });

  test('takes longer for "slow"', async () => {
    const request = fakePlaceProvider.search("slow");
    await expectToTake(request, FAKE_SLOW_DELAY_MS);
    expect((await request).map(({ placeId }) => placeId)).toEqual([SLOW_PLACE_ID]);
  });

  test('fails for "fail"', async () => {
    const rejection = expect(fakePlaceProvider.search("fail")).rejects.toThrow("Fake search failure");
    await vi.advanceTimersByTimeAsync(FAKE_DELAY_MS);
    await rejection;
  });

  test("rejects when aborted before it starts", async () => {
    const search = fakePlaceProvider.search("goa", { signal: AbortSignal.abort() });
    await expect(search).rejects.toMatchObject({ name: "AbortError" });
    expect(vi.getTimerCount()).toBe(0);
  });

  test("rejects when aborted during the wait", async () => {
    const controller = new AbortController();
    const rejection = expect(
      fakePlaceProvider.search("goa", { signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(FAKE_DELAY_MS - 1);
    controller.abort();
    await rejection;
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("fakePlaceProvider.getPlace", () => {
  test("returns the details", async () => {
    expect(await finish(fakePlaceProvider.getPlace(HOTEL))).toEqual({
      placeId: HOTEL,
      label: "Sea View Hotel",
      address: "Calangute, Goa, India",
      isLodging: true,
      location: { lat: 15.5439, lng: 73.7553 },
      photo: { url: expect.stringMatching(/^data:image\/svg\+xml,/), attribution: "Sample photo" },
    });
  });

  test("rejects for an unknown id", async () => {
    const rejection = expect(fakePlaceProvider.getPlace("unknown")).rejects.toThrow("unknown");
    await vi.advanceTimersByTimeAsync(FAKE_DELAY_MS);
    await rejection;
  });
});

describe("fakePlaceProvider with the slow and failing places", () => {
  test("getPlace takes longer for the slow place", async () => {
    const request = fakePlaceProvider.getPlace(SLOW_PLACE_ID);
    await expectToTake(request, FAKE_SLOW_DELAY_MS);
    expect(await request).toMatchObject({ placeId: SLOW_PLACE_ID });
  });

  test("getPlace rejects for the failing place after the normal delay", async () => {
    const request = fakePlaceProvider.getPlace(FAILING_PLACE_ID);
    const rejection = expect(request).rejects.toThrow("Fake place failure");
    await expectToTake(request, FAKE_DELAY_MS);
    await rejection;
  });

  test.each([SLOW_PLACE_ID, FAILING_PLACE_ID])("search still finds %s", async (placeId) => {
    const { label } = FAKE_PLACES.find((place) => place.placeId === placeId)!;
    const results = await finish(fakePlaceProvider.search(label));
    expect(results.map((result) => result.placeId)).toContain(placeId);
  });
});

describe("fakeRouteProvider.getRoute", () => {
  test("returns whole minutes and meters", async () => {
    const route = await finish(getRoute(HOTEL, "fake-stone-temple"));
    expect(route).toEqual({ minutes: expect.any(Number), meters: expect.any(Number) });
    expect(Number.isInteger(route?.minutes)).toBe(true);
    expect(Number.isInteger(route?.meters)).toBe(true);
    expect(route?.minutes).toBeGreaterThan(1);
  });

  test("takes at least 1 minute", async () => {
    // About 200 m apart, which rounds to 0 minutes by car.
    const route = await finish(getRoute("fake-palolem-beach", "fake-palm-hostel"));
    expect(route?.minutes).toBe(1);
  });

  test("takes longer on foot than by car", async () => {
    const drive = await finish(getRoute(HOTEL, BEACH));
    const walk = await finish(getRoute(HOTEL, BEACH, "WALK"));
    expect(walk!.minutes).toBeGreaterThan(drive!.minutes);
    expect(walk!.meters).toBe(drive!.meters);
  });

  describe.each([
    ["from", (placeId: string) => getRoute(placeId, HOTEL)],
    ["to", (placeId: string) => getRoute(HOTEL, placeId)],
  ])("%s a special place", (_end, routeWith) => {
    test("is slow for the slow place", async () => {
      const request = routeWith(SLOW_PLACE_ID);
      await expectToTake(request, FAKE_SLOW_DELAY_MS);
      expect(await request).not.toBeNull();
    });

    test("rejects for the failing place", async () => {
      const rejection = expect(routeWith(FAILING_PLACE_ID)).rejects.toThrow("Fake route failure");
      await vi.advanceTimersByTimeAsync(FAKE_DELAY_MS);
      await rejection;
    });

    test("returns null for the place without routes", async () => {
      expect(await finish(routeWith(NO_ROUTE_PLACE_ID))).toBeNull();
    });
  });
});
