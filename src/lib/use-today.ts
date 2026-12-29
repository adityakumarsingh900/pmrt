import { useSyncExternalStore } from "react";

/** Today on this device, as YYYY-MM-DD. Not `toISOString`, which gives the date in UTC. */
export function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const subscribe = () => () => {};

/** Null in the prerendered page, which cannot know the visitor's date. */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, localToday, () => null);
}
