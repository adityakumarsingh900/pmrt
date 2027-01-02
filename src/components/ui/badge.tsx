import type { ComponentProps } from "react";

type BadgeProps = ComponentProps<"span"> & {
  /** Only supports the text, which must carry the meaning by itself. */
  tone?: "neutral" | "accent" | "danger";
};

// Every tone has a border, so they are all the same size. Neutral uses the faint `line` colour,
// because an `accent` border would make it look like a button.
// On paper, where browsers leave out background colours, every tone is dark text in an outline.
const COLOURS = {
  neutral: "border-line bg-accent-soft text-ink",
  accent: "border-transparent bg-accent text-on-accent",
  danger: "border-transparent bg-danger text-on-accent",
};

export function Badge({ tone = "neutral", className = "", ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex shrink-0 items-center rounded-full border px-2.25 py-0.25 text-13 font-semibold whitespace-nowrap print:border-field-line print:bg-transparent print:text-ink ${COLOURS[tone]} ${className}`}
    />
  );
}
