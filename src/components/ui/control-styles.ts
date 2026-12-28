// Shared by Button and IconButton. Disabled is a solid colour, because fading the control
// drops its text below 4.5:1.
export const CONTROL =
  "rounded-button transition-[background-color,filter] disabled:cursor-not-allowed disabled:bg-accent-soft disabled:text-ink-soft";

// The filter darkens the text too: at 88% the secondary button's text is still about 5.34:1.
export const DARKEN_ON_HOVER =
  "enabled:cursor-pointer enabled:hover:brightness-94 enabled:active:brightness-88";

export const TINT_ON_HOVER = "enabled:cursor-pointer enabled:hover:bg-ink/8 enabled:active:bg-ink/8";
