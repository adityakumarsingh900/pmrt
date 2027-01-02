export type Photo = {
  src: string;
  alt: string;
  title: string;
  author: string;
  sourceUrl: string;
  licence: string;
  licenceUrl: string;
};

const CC_BY_SA_4 = { licence: "CC BY-SA 4.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/" };
const CC_BY_SA_3 = { licence: "CC BY-SA 3.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/" };

/** Cropped copies of Wikimedia Commons photos. The licences require the credit to be shown. */
export const PHOTOS = {
  homeBanner: {
    src: "/photos/home-banner.jpg",
    alt: "Sandy bay with red rocks, blue sea and palm trees",
    title: "BeachFun",
    author: "Sam 8393",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:BeachFun.jpg",
    ...CC_BY_SA_4,
  },
  goa: {
    src: "/photos/goa.jpg",
    alt: "Families on a sandy beach lined with palm trees",
    title: "Palolem Beach, South Goa",
    author: "iMahesh",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Palolem_Beach,_South_Goa.jpg",
    ...CC_BY_SA_4,
  },
  hampi: {
    src: "/photos/hampi.jpg",
    alt: "Carved stone temple tower among ruins and rocky hills",
    title: "Wide angle of Galigopuram of Virupaksha Temple, Hampi (04) (cropped)",
    author: "iMahesh",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:Wide_angle_of_Galigopuram_of_Virupaksha_Temple,_Hampi_(04)_(cropped).jpg",
    ...CC_BY_SA_4,
  },
  jaipur: {
    src: "/photos/jaipur.jpg",
    alt: "Pink sandstone front of the Hawa Mahal with rows of small windows",
    title: "East facade Hawa Mahal Jaipur from ground level (July 2022) - img 01",
    author: "Chainwit.",
    sourceUrl:
      "https://commons.wikimedia.org/wiki/File:East_facade_Hawa_Mahal_Jaipur_from_ground_level_(July_2022)_-_img_01.jpg",
    ...CC_BY_SA_4,
  },
  kumarakom: {
    src: "/photos/kumarakom.jpg",
    alt: "Boat on a wide backwater lined with palm trees",
    title: "Kumarkom",
    author: "Jigyasu",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Kumarkom.jpg",
    ...CC_BY_SA_4,
  },
  udaipur: {
    src: "/photos/udaipur.jpg",
    alt: "White palace on a lake with a small boat in front",
    title: "Udaipur Lake Palace",
    author: "Flicka",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Udaipur_Lake_Palace.jpg",
    ...CC_BY_SA_3,
  },
  oldGoaChurch: {
    src: "/photos/old-goa-church.jpg",
    alt: "Stone front of the Basilica of Bom Jesus",
    title: "Front Elevation of Basilica of Bom Jesus",
    author: "iMahesh",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Front_Elevation_of_Basilica_of_Bom_Jesus.jpg",
    ...CC_BY_SA_4,
  },
  fortAguada: {
    src: "/photos/fort-aguada.jpg",
    alt: "Stone fort wall and round bastion beside a beach",
    title: "Fort aguada",
    author: "Nanasur",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Fort_aguada.jpg",
    ...CC_BY_SA_3,
  },
  calanguteSunset: {
    src: "/photos/calangute-sunset.jpg",
    alt: "Orange sunset over waves and dark rocks",
    title: "Sunset at Calangute",
    author: "Aditya Mandke",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Sunset_at_Calangute.jpg",
    ...CC_BY_SA_4,
  },
} as const satisfies Record<string, Photo>;

/** The photos that need a credit when `urls` are shown: each one once, in the order of `PHOTOS`. */
export function usedPhotos(urls: string[]): Photo[] {
  return Object.values(PHOTOS).filter(({ src }) => urls.includes(src));
}
