import { Panel } from "@/components/ui/panel";
import { PhotoCard } from "@/components/ui/photo-card";
import { PHOTOS } from "@/content/photos";

const CARD = {
  // On a phone the card is taller than the photo, so the photo is wider than the card.
  sizes: "(min-width: 768px) 285px, 55vw",
  className: "h-[150px] min-w-0 flex-1 md:h-[190px]",
};

export function ExampleDay() {
  return (
    <section aria-labelledby="example-day-heading" className="mt-11">
      <h2 id="example-day-heading" className="text-24 font-semibold">
        See each day as a row of places
      </h2>
      <p className="mt-1 max-w-[600px] text-16 text-on-backdrop-soft">
        Move a card and the travel between places updates. The last place of the day becomes that
        night&apos;s stay.
      </p>
      <Panel className="mt-5 p-4 md:flex md:items-center md:p-[18px]">
        <div className="md:w-[150px] md:shrink-0">
          <h3 className="text-32 font-semibold">Day 2</h3>
          <p className="text-14 text-ink-soft">Goa, sample day</p>
        </div>
        <div className="mt-4 flex items-center md:mt-0 md:flex-1">
          {/* A phone has room for the last two places only. */}
          <div className="hidden md:contents">
            <PhotoCard {...CARD} title="Old Goa Church" photo={PHOTOS.oldGoaChurch} />
            <Travel time="45 mins" distance="24 km" />
          </div>
          <PhotoCard {...CARD} title="Fort Aguada" photo={PHOTOS.fortAguada} />
          <Travel time="15 mins" distance="8 km" />
          <PhotoCard {...CARD} title="Sea View Hotel" photo={PHOTOS.calanguteSunset} />
        </div>
      </Panel>
    </section>
  );
}

function Travel({ time, distance }: { time: string; distance: string }) {
  return (
    <div className="w-14 shrink-0 px-0.5 text-center md:w-[72px] md:px-2 text-14">
      <p className="border-b border-line pb-1 font-semibold">{time}</p>
      <p className="pt-1 text-ink-soft">{distance}</p>
    </div>
  );
}
