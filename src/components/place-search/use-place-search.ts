import { useEffect, useRef, useState } from "react";
import type { PlaceProvider, PlaceSuggestion } from "@/providers/types";

export const SEARCH_DELAY_MS = 300;
/** Counted after trimming. */
export const MIN_SEARCH_LENGTH = 3;

type SearchState = {
  /** `searching` starts with the typing delay, before the request is sent. */
  status: "idle" | "searching" | "results" | "empty" | "failed";
  places: PlaceSuggestion[];
};

const IDLE: SearchState = { status: "idle", places: [] };

export function usePlaceSearch(provider: PlaceProvider, nearPlaceId?: string) {
  const [state, setState] = useState(IDLE);
  const latest = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      latest.current?.abort();
      // Next.js can hide this page and show it again later. Without this, it would come back
      // still searching.
      setState(IDLE);
    },
    [],
  );

  /** Replaces any earlier search. A query that is too short only stops it. */
  function search(query: string, delayMs = SEARCH_DELAY_MS) {
    latest.current?.abort();
    const text = query.trim();
    if (text.length < MIN_SEARCH_LENGTH) {
      setState(IDLE);
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    latest.current = controller;
    setState({ status: "searching", places: [] });

    const timer = setTimeout(async () => {
      let next: SearchState;
      try {
        const places = await provider.search(text, { nearPlaceId, signal });
        next = { status: places.length > 0 ? "results" : "empty", places };
      } catch {
        next = { status: "failed", places: [] };
      }
      // A provider may still answer after an abort.
      if (!signal.aborted) setState(next);
    }, delayMs);
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  }

  return { ...state, search };
}
