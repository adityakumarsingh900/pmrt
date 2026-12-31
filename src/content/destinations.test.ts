import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { FAKE_PLACES } from "@/providers/fake-places";
import { DESTINATIONS } from "./destinations";
import { PHOTOS } from "./photos";

const PUBLIC_DIR = fileURLToPath(new URL("../../public", import.meta.url));

describe("DESTINATIONS", () => {
  test.each(DESTINATIONS)("$label matches a fake place", ({ placeId, label, address }) => {
    const place = FAKE_PLACES.find((candidate) => candidate.placeId === placeId);
    expect(place).toMatchObject({ placeId, label, address });
  });
});

describe("PHOTOS", () => {
  test.each(Object.entries(PHOTOS))("%s has a file and a full credit", (_name, photo) => {
    expect(photo.src).toMatch(/^\/photos\//);
    expect(existsSync(PUBLIC_DIR + photo.src)).toBe(true);
    for (const [field, value] of Object.entries(photo)) {
      expect(value.trim(), field).not.toBe("");
    }
  });
});
