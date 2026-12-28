"use client";

import type { ComponentProps, MouseEvent } from "react";
import { CONTROL, DARKEN_ON_HOVER, TINT_ON_HOVER } from "./control-styles";

type ButtonProps = ComponentProps<"button"> & {
  /** `ghost` is only for panels and cards. */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
};

const COLOURS = {
  primary: "bg-accent text-on-accent",
  secondary: "bg-accent-soft text-accent",
  ghost: "text-accent",
  danger: "bg-danger text-on-accent",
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
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-4 py-2 text-14 font-semibold pointer-fine:min-h-9 pointer-fine:py-1.5 ${CONTROL} ${COLOURS[variant]} ${loading ? "enabled:cursor-progress" : hover} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

function Spinner() {
  return (
    <span
      aria-hidden
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
    />
  );
}
