import type { ComponentProps } from "react";
import { CONTROL, DARKEN_ON_HOVER, TINT_ON_HOVER } from "./control-styles";

type IconButtonProps = Omit<ComponentProps<"button">, "aria-label"> & {
  /** Read by screen readers, because the button shows only an icon. */
  label: string;
  /** `surface` is for the backdrop, `ghost` for panels and cards. */
  variant?: "surface" | "ghost";
};

const COLOURS = {
  surface: `bg-panel text-ink ${DARKEN_ON_HOVER}`,
  ghost: `text-ink-soft ${TINT_ON_HOVER}`,
};
// The look of `disabled` in CONTROL, for buttons that must keep keyboard focus.
const ARIA_DISABLED = "cursor-not-allowed bg-accent-soft text-ink-soft";

export function IconButton({
  label,
  variant = "ghost",
  type = "button",
  className = "",
  ...props
}: IconButtonProps) {
  const isAriaDisabled = props["aria-disabled"] === true || props["aria-disabled"] === "true";

  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      className={`inline-flex size-11 shrink-0 items-center justify-center pointer-fine:size-9 print:hidden ${CONTROL} ${isAriaDisabled ? ARIA_DISABLED : COLOURS[variant]} ${className}`}
    />
  );
}
