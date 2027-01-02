"use client";

import type { ComponentProps, MouseEvent } from "react";
import { BUTTON_SHAPE, CONTROL, DARKEN_ON_HOVER, TINT_ON_HOVER } from "./control-styles";
import { Spinner } from "./spinner";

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
      className={`print:hidden ${BUTTON_SHAPE} ${CONTROL} ${COLOURS[variant]} ${loading ? "enabled:cursor-progress" : hover} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
