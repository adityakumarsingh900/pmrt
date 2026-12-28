"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./icon-button";
import { CloseIcon } from "./icons";

type DialogProps = {
  open: boolean;
  /** Called once for Escape or the close button. Set `open` to false here. */
  onClose: () => void;
  title: string;
  /** Mounted only while open, so a form starts fresh each time. */
  children: ReactNode;
  footer?: ReactNode;
};

/**
 * A modal pop-up. Clicking outside does not close it, because that could lose typed text.
 *
 * On opening, focus goes to the element marked `data-autofocus`, or else to the close button.
 * On closing, it returns to the element that opened the pop-up. If that element has been
 * deleted, the caller must move focus itself.
 */
export function Dialog({ open, onClose, title, children, footer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect, because its cleanup runs while a removed dialog is still in the page.
  // Closing it any later would not return focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    // React's `autoFocus` runs before the dialog is shown, so it has no effect here.
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file input inside the dialog also sends `cancel`, and that one bubbles.
        if (event.target !== event.currentTarget) return;
        // Escape. Tell the parent now: until the late `close` event, `open` would still be
        // true, and pressing the opener again would do nothing. The effect closes the dialog.
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // A fallback, for when the browser closes the dialog without a `cancel` event. This
        // event arrives late: by now the parent may have closed the dialog, or it may be open
        // again. Only the browser leaves it closed while `open` is still true.
        if (open && !event.currentTarget.open) onClose();
      }}
      // `open:flex`, because a plain `flex` would show the closed dialog.
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col overflow-hidden rounded-panel bg-card text-ink backdrop:bg-ink/60 open:flex"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 py-3 pr-3 pl-5">
        <h2 id={titleId} className="min-w-0 py-1.5 text-24 font-semibold wrap-anywhere">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      {/* The margin and padding leave room for focus rings, on this area and inside it. */}
      <div className="mx-1 min-h-0 overflow-y-auto px-4 pt-1 pb-5 wrap-anywhere">
        {open && children}
      </div>
      {open && footer && (
        <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-line px-5 py-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}
