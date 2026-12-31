import { PHOTOS, type Photo } from "@/content/photos";
import type { PlaceDetails } from "./types";

function samplePhoto(isLodging: boolean): PlaceDetails["photo"] {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="${isLodging ? "#a5b4fc" : "#99f6e4"}"/></svg>`;
  return { url: `data:image/svg+xml,${encodeURIComponent(svg)}`, attribution: "Sample photo" };
}

function place(
  id: string,
  label: string,
  address: string,
  lat: number,
  lng: number,
  { isLodging = false, photo }: { isLodging?: boolean; photo?: Photo } = {},
): PlaceDetails {
  return {
    placeId: `fake-${id}`,
    label,
    address,
    isLodging,
    location: { lat, lng },
    photo: photo ? { url: photo.src, attribution: `${photo.author}, ${photo.licence}` } : samplePhoto(isLodging),
  };
}

/**
 * Routes to or from these places are slow, fail, or do not exist.
 * Details of the slow and failing places are slow or fail too. Searching still finds all three.
 */
export const SLOW_PLACE_ID = "fake-slow-lighthouse";
export const FAILING_PLACE_ID = "fake-broken-bridge";
export const NO_ROUTE_PLACE_ID = "fake-remote-island";

export const FAKE_PLACES: PlaceDetails[] = [
  place("goa", "Goa", "Goa, India", 15.4909, 73.8278, { photo: PHOTOS.goa }),
  place("hampi", "Hampi", "Hampi, Karnataka, India", 15.335, 76.46, { photo: PHOTOS.hampi }),
  place("jaipur", "Jaipur", "Jaipur, Rajasthan, India", 26.9124, 75.7873, { photo: PHOTOS.jaipur }),
  place("kumarakom", "Kumarakom", "Kumarakom, Kerala, India", 9.6175, 76.4301, { photo: PHOTOS.kumarakom }),
  place("udaipur", "Udaipur", "Udaipur, Rajasthan, India", 24.5854, 73.7125, { photo: PHOTOS.udaipur }),
  place("bengaluru", "Bengaluru", "Bengaluru, Karnataka, India", 12.9716, 77.5946),
  place("goa-airport", "Goa Airport", "Dabolim, Goa, India", 15.3808, 73.8314),
  place("baga-beach", "Baga Beach", "Baga, Goa, India", 15.5553, 73.7517),
  place("fort-aguada", "Fort Aguada", "Candolim, Goa, India", 15.4925, 73.7737),
  place("old-goa-church", "Old Goa Church", "Old Goa, Goa, India", 15.5009, 73.9116),
  place("palolem-beach", "Palolem Beach", "Canacona, Goa, India", 15.01, 74.0232),
  place("spice-farm", "Spice Farm", "Ponda, Goa, India", 15.41, 74.02),
  place("sea-view-hotel", "Sea View Hotel", "Calangute, Goa, India", 15.5439, 73.7553, { isLodging: true }),
  place("palm-hostel", "Palm Hostel", "Palolem, Goa, India", 15.0115, 74.025, { isLodging: true }),
  place("stone-temple", "Stone Temple", "Hampi, Karnataka, India", 15.3423, 76.4752),
  place("river-guesthouse", "River Guesthouse", "Hampi, Karnataka, India", 15.3376, 76.4621, { isLodging: true }),
  place("city-hotel", "City Hotel", "Bengaluru, Karnataka, India", 12.975, 77.605, { isLodging: true }),
  place("slow-lighthouse", "Slow Lighthouse", "Slow routes, Goa, India", 15.47, 73.78),
  place("broken-bridge", "Broken Bridge", "Failing routes, Goa, India", 15.52, 73.85),
  place("remote-island", "Remote Island", "No routes, Goa, India", 15.35, 73.7),
];
