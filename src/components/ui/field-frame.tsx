import { useId, type ComponentProps, type ReactNode } from "react";

/** Shared by TextField and TextArea. */
export type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
};

type ControlProps = Pick<
  ComponentProps<"input">,
  "id" | "aria-describedby" | "aria-invalid" | "className"
>;

type FieldFrameProps = Omit<FieldProps, "label"> &
  ControlProps & {
    /** Without it, the control needs another name, such as `aria-labelledby`. */
    label?: string;
    /** Renders the control. Put all of these props on it. */
    children: (control: ControlProps) => ReactNode;
  };

/** The label, hint and error around a text control, and the control's look. */
export function FieldFrame({
  label,
  hint,
  error,
  id,
  className = "",
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  children,
}: FieldFrameProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hintId = hint && `${controlId}-hint`;
  const errorId = error && `${controlId}-error`;

  return (
    <div className={`flex min-w-0 flex-col gap-1 wrap-anywhere ${className}`}>
      {label && (
        <label htmlFor={controlId} className="text-14 font-semibold text-ink">
          {label}
        </label>
      )}
      {children({
        id: controlId,
        "aria-describedby": [describedBy, hintId, errorId].filter(Boolean).join(" ") || undefined,
        "aria-invalid": error ? true : invalid,
        // 16 px on every device, because iPhones zoom in on smaller text.
        // The thicker error border takes its extra pixel from the padding, so the text does not move.
        className:
          "min-h-11 w-full min-w-0 appearance-none rounded-button border border-field-line bg-card px-3 py-2 text-16 text-ink placeholder:text-ink-soft disabled:cursor-not-allowed disabled:bg-accent-soft disabled:text-ink-soft aria-invalid:border-2 aria-invalid:border-danger aria-invalid:px-2.75",
      })}
      {hint && (
        <p id={hintId} className="text-13 text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-14 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
