import type { ComponentProps } from "react";
import { FieldFrame, type FieldProps } from "./field-frame";

/** Only for panels and cards: the error is too dark to read on the backdrop. */
type TextFieldProps = ComponentProps<"input"> & FieldProps;

export function TextField({
  label,
  hint,
  error,
  id,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextFieldProps) {
  return (
    <FieldFrame
      label={label}
      hint={hint}
      error={error}
      id={id}
      className={className}
      aria-describedby={describedBy}
      aria-invalid={invalid}
    >
      {(control) => <input {...props} {...control} />}
    </FieldFrame>
  );
}
