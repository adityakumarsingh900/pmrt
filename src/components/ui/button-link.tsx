import Link from "next/link";
import type { ComponentProps } from "react";
import { BUTTON_SHAPE } from "./control-styles";

/** A link that looks like a primary Button, for a main action that opens another page. */
export function ButtonLink({ className = "", ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={`print:hidden ${BUTTON_SHAPE} rounded-button border-transparent bg-accent text-on-accent transition-[filter] hover:brightness-94 active:brightness-88 ${className}`}
    />
  );
}
