import Image from "next/image";
import { PHOTOS } from "@/content/photos";

/** The photo reaches behind whatever follows the text. The page's wrapper must be `relative isolate`. */
export function HomeBanner() {
  return (
    <>
      <BannerPhoto />
      <p className="pt-4 text-18 font-semibold md:pt-[22px]">Itinerary Studio</p>
      <h1 className="mt-9 w-fit text-36 font-semibold tracking-tight md:mt-[86px] md:text-56">
        Plan your trip <br />
        one day at a time
      </h1>
      <p className="mt-4 max-w-[560px] text-16 md:text-18">
        Add the places you want to visit and drag them into order. Travel times, each night&apos;s
        stay and a trip dashboard fill in for you.
      </p>
    </>
  );
}

function BannerPhoto() {
  return (
    <div className="absolute inset-x-0 top-0 -z-10 h-[470px] mask-[linear-gradient(to_bottom,black_65%,transparent)] md:h-[640px]">
      <Image
        src={PHOTOS.homeBanner.src}
        alt=""
        fill
        sizes="100vw"
        loading="eager"
        fetchPriority="high"
        className="object-cover object-[65%_50%] md:object-center"
      />
      {/* At least 70% dark behind the text, which is 4.8:1 for white text on a white photo. */}
      <div className="absolute inset-0 bg-linear-to-b from-backdrop/85 to-backdrop/70 md:bg-linear-to-r md:via-backdrop/70 md:via-[max(50%,640px)] md:to-backdrop/0 md:to-[max(80%,900px)]" />
    </div>
  );
}
