import type { ReactNode } from "react";

/**
 * Keeps white text readable on any photo. Place it in a `relative overflow-hidden` container.
 *
 * It grows with its text, so the caller limits the number of lines. A focusable element inside
 * needs 4 px of free space around it, or the container cuts off its focus ring.
 */
export function PhotoOverlay({
  className = "",
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      // The fade is only in the 32 px of top padding, so all text has at least 60% dark behind it.
      // That is 4.89:1 on a white photo.
      className={`absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,rgb(6_20_32/0.88),rgb(6_20_32/0.60)_calc(100%-32px),rgb(6_20_32/0))] px-3 pt-[32px] pb-3 wrap-anywhere text-on-backdrop ${className}`}
    >
      {children}
    </div>
  );
}
