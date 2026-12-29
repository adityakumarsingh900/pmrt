import { PHOTOS, type Photo } from "./photos";

export type Destination = { placeId: string; label: string; address: string; region: string; photo: Photo };

/** The place ids are fake. Phase 3 replaces them with Google place ids. */
export const DESTINATIONS: Destination[] = [
  {
    placeId: "fake-goa",
    label: "Goa",
    address: "Goa, India",
    region: "India's west coast",
    photo: PHOTOS.goa,
  },
  {
    placeId: "fake-hampi",
    label: "Hampi",
    address: "Hampi, Karnataka, India",
    region: "Karnataka",
    photo: PHOTOS.hampi,
  },
  {
    placeId: "fake-jaipur",
    label: "Jaipur",
    address: "Jaipur, Rajasthan, India",
    region: "Rajasthan",
    photo: PHOTOS.jaipur,
  },
  {
    placeId: "fake-kumarakom",
    label: "Kumarakom",
    address: "Kumarakom, Kerala, India",
    region: "Kerala backwaters",
    photo: PHOTOS.kumarakom,
  },
  {
    placeId: "fake-udaipur",
    label: "Udaipur",
    address: "Udaipur, Rajasthan, India",
    region: "Rajasthan",
    photo: PHOTOS.udaipur,
  },
];
