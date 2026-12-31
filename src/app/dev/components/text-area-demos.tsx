import { TextArea } from "@/components/ui/text-area";

export function TextAreaDemos() {
  return (
    <div
      role="group"
      aria-label="Text areas"
      className="grid grid-cols-1 items-start gap-4 rounded-card bg-card p-4 sm:grid-cols-2"
    >
      <TextArea label="Plain" placeholder="Placeholder" />
      <TextArea label="With hint" hint="Optional." defaultValue={"First line\nSecond line"} />
      <TextArea label="With error" error="Write something." />
      <TextArea label="Disabled" defaultValue="Cannot be changed" disabled />
    </div>
  );
}
