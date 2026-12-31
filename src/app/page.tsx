import { ExampleDay } from "@/components/home/example-day";
import { HomeBanner } from "@/components/home/home-banner";
import { TripStarter } from "@/components/home/trip-starter";
import { PhotoCredits } from "@/components/photo-credits";

export default function HomePage() {
  return (
    // `isolate` keeps the banner photo behind the content, but above the page's backdrop.
    <div className="relative isolate">
      <div className="mx-auto max-w-[1280px] px-4 pb-8 md:px-12 md:pb-10">
        <main>
          <HomeBanner />
          <TripStarter />
          <ExampleDay />
        </main>
        <PhotoCredits />
      </div>
    </div>
  );
}
