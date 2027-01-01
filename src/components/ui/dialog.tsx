"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { keyboardInsets } from "@/lib/keyboard-insets";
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
 * Keeps an open dialog in the part of the page that the phone keyboard leaves visible. Browsers
 * lay a page out as if the keyboard were not there, and only `visualViewport` reports it.
 *
 * Writes to the element and not to React state, because these events arrive on every frame.
 */
function avoidKeyboard(dialog: HTMLDialogElement) {
  const visible = window.visualViewport;
  if (!visible) return () => {};
  let current = { top: 0, bottom: 0 };

  function update() {
    if (!visible) return;
    const next = keyboardInsets(visible, document.documentElement.clientHeight);
    if (next.top === current.top && next.bottom === current.bottom) return;
    current = next;
    dialog.style.setProperty("--covered-top", `${next.top}px`);
    dialog.style.setProperty("--covered-bottom", `${next.bottom}px`);
    dialog.toggleAttribute("data-keyboard", next.top + next.bottom > 0);
    // Another pop-up may lie over this one and have the focus.
    const focused = document.activeElement;
    if (dialog.contains(focused)) focused?.scrollIntoView({ block: "nearest" });
  }

  update();
  visible.addEventListener("resize", update);
  visible.addEventListener("scroll", update);
  return () => {
    visible.removeEventListener("resize", update);
    visible.removeEventListener("scroll", update);
    dialog.style.removeProperty("--covered-top");
    dialog.style.removeProperty("--covered-bottom");
    dialog.removeAttribute("data-keyboard");
  };
}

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
    const stopAvoidingKeyboard = avoidKeyboard(dialog);
    // React's `autoFocus` runs before the dialog is shown, so it has no effect here.
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      dialog.close();
      stopAvoidingKeyboard();
    };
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
      // The automatic margins centre it between `top` and `bottom`.
      className="group/dialog top-(--covered-top,0px) bottom-(--covered-bottom,0px) m-auto max-h-[calc(100dvh-2rem-var(--covered-top,0px)-var(--covered-bottom,0px))] w-[calc(100%-2rem)] max-w-md flex-col overflow-hidden rounded-panel bg-card text-ink backdrop:bg-ink/60 open:flex"
    >
      {/* `data-keyboard` marks a short pop-up, which gives up spacing for its content. */}
      <div className="flex shrink-0 items-start justify-between gap-3 py-3 pr-3 pl-5 group-data-keyboard/dialog:py-1">
        <h2
          id={titleId}
          className="min-w-0 py-1.5 text-24 font-semibold wrap-anywhere group-data-keyboard/dialog:py-2 group-data-keyboard/dialog:text-18"
        >
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </div>
      {/* The margin and padding leave room for focus rings, on this area and inside it. */}
      <div className="mx-1 min-h-0 overflow-y-auto px-4 pt-1 pb-5 wrap-anywhere group-data-keyboard/dialog:scroll-py-2 group-data-keyboard/dialog:overscroll-contain group-data-keyboard/dialog:pb-3">
        {open && children}
      </div>
      {open && footer && (
        <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-line px-5 py-4 group-data-keyboard/dialog:gap-2 group-data-keyboard/dialog:px-4 group-data-keyboard/dialog:py-2">
          {footer}
        </div>
      )}
    </dialog>
  );
}
