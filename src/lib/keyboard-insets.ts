/** The fields of `window.visualViewport` that matter here. */
type VisibleArea = { height: number; offsetTop: number; scale: number };

/** Browsers can report a scale slightly above 1 without any zoom. */
const MAX_UNZOOMED_SCALE = 1.01;
/** Less than this is the browser's own bars. */
const MIN_KEYBOARD_HEIGHT = 100;

/** The space covered above and below the visible part of the page, in px. Zero without a keyboard. */
export function keyboardInsets(
  { height, offsetTop, scale }: VisibleArea,
  pageHeight: number,
): { top: number; bottom: number } {
  // Pinch zoom shrinks the visible area too.
  if (scale > MAX_UNZOOMED_SCALE) return { top: 0, bottom: 0 };
  const top = Math.max(0, offsetTop);
  const bottom = Math.max(0, pageHeight - offsetTop - height);
  return top + bottom < MIN_KEYBOARD_HEIGHT ? { top: 0, bottom: 0 } : { top, bottom };
}
