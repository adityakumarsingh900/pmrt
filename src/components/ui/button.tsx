"use client";

import type { ComponentProps, MouseEvent } from "react";
import { CONTROL, DARKEN_ON_HOVER, TINT_ON_HOVER } from "./control-styles";

type ButtonProps = ComponentProps<"button"> & {
  /** `ghost` is only for panels and cards. */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
};

// Every variant has a border, mostly transparent, so they are all the same size.
const COLOURS = {
  primary: "border-transparent bg-accent text-on-accent",
  secondary: "border-accent bg-accent-soft text-accent disabled:border-transparent",
  ghost: "border-transparent text-accent",
  danger: "border-transparent bg-danger text-on-accent",
};

// Stops the click's default action too, which is what submits a form.
function ignoreClick(event: MouseEvent) {
  event.preventDefault();
}

export function Button({
  variant = "primary",
  loading = false,
  type = "button",
  className = "",
  onClick,
  children,
  ...props
}: ButtonProps) {
  const hover = variant === "ghost" ? TINT_ON_HOVER : DARKEN_ON_HOVER;

  return (
    <button
      {...props}
      // Not `disabled` while loading: that would drop keyboard focus.
      {...(loading && { "aria-disabled": true, "aria-busy": true })}
      type={type}
      onClick={loading ? ignoreClick : onClick}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-3.75 py-1.75 text-14 font-semibold pointer-fine:min-h-9 pointer-fine:py-1.25 ${CONTROL} ${COLOURS[variant]} ${loading ? "enabled:cursor-progress" : hover} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

// Sits in the side padding: the negative margins cancel its width and the gap, so the button
// does not grow while loading.
function Spinner() {
  return (
    <span
      aria-hidden
      className="-mr-1.5 -ml-3.5 size-3 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
    />
  );
}
