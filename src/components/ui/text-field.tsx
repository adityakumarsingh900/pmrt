import { useId, type ComponentProps } from "react";

/** Only for panels and cards: the error is too dark to read on the backdrop. */
type TextFieldProps = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
  /** No border or background, for a field inside a bar. */
  bare?: boolean;
};

// Wider than the field, so the text lines up with the label but stays clear of the focus ring.
const BARE = "-mx-2 w-[calc(100%+1rem)] bg-transparent px-2";

export function TextField({
  label,
  hint,
  error,
  bare = false,
  id,
  className = "",
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint && `${inputId}-hint`;
  const errorId = error && `${inputId}-error`;
  // The thicker border takes its extra pixel from the padding, so the text does not move.
  const boxed = error
    ? "w-full border-2 border-danger bg-card px-2.75"
    : "w-full border border-field-line bg-card px-3";

  return (
    <div className={`flex min-w-0 flex-col gap-1 wrap-anywhere ${className}`}>
      <label htmlFor={inputId} className="text-14 font-semibold text-ink">
        {label}
      </label>
      <input
        {...props}
        id={inputId}
        aria-describedby={[describedBy, hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : invalid}
        // 16 px on every device, because iPhones zoom in on smaller text.
        className={`min-h-11 min-w-0 appearance-none rounded-button py-2 text-16 text-ink placeholder:text-ink-soft disabled:cursor-not-allowed disabled:bg-accent-soft disabled:text-ink-soft ${bare ? BARE : boxed}`}
      />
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
