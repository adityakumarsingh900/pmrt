import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
  as?: "div" | "article";
};

/** Sets no padding. Does not hide overflow, because that would cut off focus rings. */
export function Card({ as: Tag = "div", className = "", ...props }: CardProps) {
  return <Tag {...props} className={`rounded-card bg-card text-ink shadow-card ${className}`} />;
}
