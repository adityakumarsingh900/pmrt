import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Panel } from "@/components/ui/panel";
import { PhotoOverlay } from "@/components/ui/photo-overlay";

export function SurfaceDemos() {
  return (
    <div className="flex flex-col gap-4">
      <Panel as="section" aria-label="Panel demo" className="flex flex-col gap-4 p-4">
        <p>A panel holds cards and controls.</p>
        <Card as="article" aria-label="Card demo" className="flex flex-col gap-3 p-4">
          <p>A card on a panel.</p>
          <BadgeRow />
        </Card>
        <BadgeRow />
      </Panel>
      <BadgeRow />
    </div>
  );
}

function BadgeRow() {
  return (
    <div className="flex flex-wrap gap-2">
      <Badge>Balanced</Badge>
      <Badge tone="accent">Easy</Badge>
      <Badge tone="danger">Packed</Badge>
    </div>
  );
}

// Plain blocks stand in for the brightest and darkest photos.
const PHOTOS = [
  { label: "White photo, one line", name: "Old Harbour", className: "bg-card" },
  {
    label: "White photo, three lines",
    name: "The Museum of Contemporary Art and Design, Old Harbour",
    className: "bg-card",
  },
  { label: "Dark photo", name: "Old Harbour", className: "bg-ink" },
];

export function PhotoOverlayDemos() {
  return (
    <div className="flex flex-wrap gap-4">
      {PHOTOS.map(({ label, name, className }) => (
        <div
          key={label}
          role="group"
          aria-label={label}
          className={`relative h-36 w-stop-card overflow-hidden rounded-card ${className}`}
        >
          <PhotoOverlay>
            <p className="line-clamp-3 text-14 font-semibold">{name}</p>
          </PhotoOverlay>
        </div>
      ))}
    </div>
  );
}
