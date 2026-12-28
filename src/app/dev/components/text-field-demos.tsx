import { TextField } from "@/components/ui/text-field";

const SURFACES = [
  { name: "a panel", className: "rounded-panel bg-panel" },
  { name: "a card", className: "rounded-card bg-card" },
];

export function TextFieldDemos() {
  return (
    <div className="flex flex-col gap-4">
      {SURFACES.map(({ name, className }) => (
        <div
          key={name}
          role="group"
          aria-label={`Text fields on ${name}`}
          className={`grid grid-cols-1 items-start gap-4 p-4 sm:grid-cols-2 ${className}`}
        >
          <TextField label="Plain" placeholder="Placeholder" />
          <TextField label="With hint" hint="You can change this later." />
          <TextField
            label="With error"
            hint="A city, region or country."
            error="Choose a destination."
            defaultValue="Atlantis"
          />
          <TextField label="Disabled" defaultValue="Lisbon" disabled />
          <TextField label="Date" type="date" defaultValue="2027-05-14" />
          <TextField label="Number" type="number" min={1} max={30} defaultValue={7} />
          <TextField
            label="A very long label that wraps onto more than one line, ending in Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch"
            error="A very long error that wraps onto more than one line, ending in Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch"
          />
        </div>
      ))}
    </div>
  );
}
