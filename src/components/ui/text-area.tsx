import type { ComponentProps } from "react";
import { FieldFrame, type FieldProps } from "./field-frame";

/** Only for panels and cards: the error is too dark to read on the backdrop. */
type TextAreaProps = ComponentProps<"textarea"> &
  Omit<FieldProps, "label"> &
  // A heading that already names the field can take the place of the label.
  ({ label: string } | { label?: undefined; "aria-labelledby": string });

/** Like TextField, for text that may contain line breaks. */
export function TextArea({
  label,
  hint,
  error,
  id,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  rows = 3,
  ...props
}: TextAreaProps) {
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
      {(control) => (
        <textarea
          {...props}
          {...control}
          rows={rows}
          // `shrink-0`, so a flex parent cannot undo the height the user drags it to.
          // The vertical padding gives up a pixel too, because the height follows the rows.
          className={`${control.className} shrink-0 resize-y aria-invalid:py-1.75`}
        />
      )}
    </FieldFrame>
  );
}
