import type { ComponentProps } from "react";

type BadgeProps = ComponentProps<"span"> & {
  /** Only supports the text, which must carry the meaning by itself. */
  tone?: "neutral" | "accent" | "danger";
};

const COLOURS = {
  neutral: "bg-accent-soft text-ink",
  accent: "bg-accent text-on-accent",
  danger: "bg-danger text-on-accent",
};

export function Badge({ tone = "neutral", className = "", ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-13 font-semibold whitespace-nowrap ${COLOURS[tone]} ${className}`}
    />
  );
}
