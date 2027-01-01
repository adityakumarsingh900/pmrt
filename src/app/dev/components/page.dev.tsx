import type { Metadata } from "next";
import { ButtonDemos } from "./button-demos";
import { CommuteFormDemos } from "./commute-form-demos";
import { DialogDemos } from "./dialog-demos";
import { PhotoCardDemos } from "./photo-card-demos";
import { PlaceCardDemos } from "./place-card-demos";
import { PlaceFormDemos } from "./place-form-demos";
import { PlaceSearchDemos } from "./place-search-demos";
import { PhotoOverlayDemos, SurfaceDemos } from "./surface-demos";
import { TextAreaDemos } from "./text-area-demos";
import { TextFieldDemos } from "./text-field-demos";

export const metadata: Metadata = { title: "Components" };

// Class names are written out in full, because Tailwind only finds complete names.
const COLOURS = [
  { name: "backdrop", className: "bg-backdrop" },
  { name: "backdrop-light", className: "bg-backdrop-light" },
  { name: "panel", className: "bg-panel" },
  { name: "card", className: "bg-card" },
  { name: "ink", className: "bg-ink" },
  { name: "ink-soft", className: "bg-ink-soft" },
  { name: "on-backdrop", className: "bg-on-backdrop" },
  { name: "on-backdrop-soft", className: "bg-on-backdrop-soft" },
  { name: "accent", className: "bg-accent" },
  { name: "on-accent", className: "bg-on-accent" },
  { name: "accent-soft", className: "bg-accent-soft" },
  { name: "line", className: "bg-line" },
  { name: "field-line", className: "bg-field-line" },
  { name: "danger", className: "bg-danger" },
];

const TEXT_SIZES = [
  { name: "text-13", className: "text-13" },
  { name: "text-14", className: "text-14" },
  { name: "text-15", className: "text-15" },
  { name: "text-16", className: "text-16" },
  { name: "text-24", className: "text-24" },
  { name: "text-32", className: "text-32" },
];

const CORNERS = [
  { name: "rounded-panel", className: "rounded-panel" },
  { name: "rounded-card", className: "rounded-card" },
  { name: "rounded-button", className: "rounded-button" },
];

export default function ComponentsPage() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8">
      <h1 className="text-32 font-semibold">Components</h1>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Colours</h2>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLOURS.map(({ name, className }) => (
            <li key={name}>
              <div className={`h-16 rounded-button border border-line ${className}`} />
              <p className="mt-1 text-14">{name}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Text sizes</h2>
        <ul className="flex flex-col gap-4">
          {TEXT_SIZES.map(({ name, className }) => (
            <li key={name} className={`flex flex-wrap gap-x-6 ${className}`}>
              <span className="font-normal">{name} normal</span>
              <span className="font-semibold">{name} semibold</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Corners</h2>
        <ul className="flex flex-wrap gap-4">
          {CORNERS.map(({ name, className }) => (
            <li
              key={name}
              className={`flex h-24 w-32 items-center justify-center bg-card text-14 text-ink ${className}`}
            >
              {name}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Board grid</h2>
        <div className="flex flex-wrap text-14 text-ink">
          <div className="flex h-24 w-stop-card items-center justify-center bg-card">stop-card</div>
          <div className="flex h-24 w-travel-gap items-center justify-center bg-accent-soft">
            travel-gap
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Buttons</h2>
        <ButtonDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Text fields</h2>
        <TextFieldDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Text areas</h2>
        <TextAreaDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Panel, card and badge</h2>
        <SurfaceDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Photo overlay</h2>
        <PhotoOverlayDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Photo card</h2>
        <PhotoCardDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Place card</h2>
        <PlaceCardDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Place search</h2>
        <PlaceSearchDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Place form</h2>
        <PlaceFormDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Commute form</h2>
        <CommuteFormDemos />
      </section>

      <section>
        <h2 className="mb-4 text-24 font-semibold">Pop-ups</h2>
        <DialogDemos />
      </section>
    </main>
  );
}
