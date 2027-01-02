import { describe, expect, test } from "vitest";
import { PHOTOS, usedPhotos } from "./photos";

describe("usedPhotos", () => {
  test("is empty without urls", () => {
    expect(usedPhotos([])).toEqual([]);
  });

  test("leaves out urls that are not in PHOTOS", () => {
    expect(usedPhotos(["data:image/svg+xml,sample", "/photos/unknown.jpg"])).toEqual([]);
  });

  test("gives a repeated url once", () => {
    expect(usedPhotos([PHOTOS.goa.src, PHOTOS.goa.src])).toEqual([PHOTOS.goa]);
  });

  test("keeps the order of PHOTOS", () => {
    expect(usedPhotos([PHOTOS.fortAguada.src, PHOTOS.hampi.src, PHOTOS.goa.src])).toEqual([
      PHOTOS.goa,
      PHOTOS.hampi,
      PHOTOS.fortAguada,
    ]);
  });
});
