import type { ComponentProps } from "react";

type PanelProps = ComponentProps<"div"> & {
  as?: "div" | "section";
};

/** Sets no padding. Does not hide overflow, because that would cut off focus rings. */
export function Panel({ as: Tag = "div", className = "", ...props }: PanelProps) {
  return <Tag {...props} className={`rounded-panel bg-panel text-ink print:rounded-none ${className}`} />;
}
