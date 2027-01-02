import { createStore } from "zustand/vanilla";
import * as checklist from "@/core/checklist";
import { setCommute } from "@/core/commutes";
import { createTrip } from "@/core/create-trip";
import * as stops from "@/core/edit-stops";
import type { StopDetails, StopPosition } from "@/core/edit-stops";
import { routeKey, tripLegs, type Route, type RouteRequest, type RouteResults } from "@/core/legs";
import { setNotes } from "@/core/notes";
import { renameTrip } from "@/core/rename-trip";
import { setStartDate } from "@/core/start-date";
import { addPreviousHotel } from "@/core/stays";
import type { ChecklistItem, Commute, NewTrip, TripDoc } from "@/core/trip";
import { changeTripLength, type TripLengthResult } from "@/core/trip-length";
import type { RouteProvider } from "@/providers/types";
import type { TripStorage } from "./trip-storage";

export const MAX_UNDO_STEPS = 50;

export type TripState = {
  trip: TripDoc | null;
  past: TripDoc[]; // oldest first, for undo
  routes: RouteResults;
  loadStatus: "pending" | "ready" | "invalid"; // "invalid": the saved trip could not be read
  saveStatus: "idle" | "saved" | "failed";
  customTravelRemoved: boolean; // the latest change was a move that removed a custom commute

  /** Reads the saved trip. Only the first call has an effect. */
  load(): void;
  /** Replaces the current trip and clears undo. */
  createTrip(input: NewTrip): void;
  /** Restores the trip before the latest undoable edit, but keeps the current checklist and notes. */
  undo(): void;
  /** Clears `customTravelRemoved` without changing the trip. */
  dismissCustomTravelRemoved(): void;

  // Edits throw when no trip is open or the input is invalid. The trip is then unchanged.
  renameTrip(title: string): void;
  /** Returns the new stop's id. */
  addStop(position: StopPosition, details: StopDetails): string;
  updateStop(stopId: string, details: StopDetails): void;
  deleteStop(stopId: string): void;
  moveStop(stopId: string, position: StopPosition): void;
  moveStopUp(stopId: string): void;
  moveStopDown(stopId: string): void;
  confirmStay(stopId: string): void;
  addPreviousHotel(dayId: string): void;
  setCommute(fromStopId: string, toStopId: string, commute: Commute | undefined): void;
  /** Sets both as one undo step. When the result is not `ok`, nothing changed. Ask the user, then call again with `moveStops: true`. */
  changeTripDates(
    dates: { startDate: string | undefined; dayCount: number },
    options?: { moveStops?: boolean },
  ): TripLengthResult;

  // Checklist and notes edits are saved like other edits, but add no undo step and keep `customTravelRemoved`.
  setItemDone(itemId: string, done: boolean): void;
  /** Returns the new item's id. */
  addChecklistItem(item: Pick<ChecklistItem, "category" | "label">): string;
  removeChecklistItem(itemId: string): void;
  resetChecklist(): void;
  setNotes(notes: string): void;
};

type Dependencies = { storage: TripStorage; routeProvider: RouteProvider; createId: () => string };

const commuteCount = (trip: TripDoc) => Object.keys(trip.commutes).length;

export function createTripStore({ storage, routeProvider, createId }: Dependencies) {
  return createStore<TripState>()((set, get) => {
    const running = new Set<string>();

    async function requestRoute(request: RouteRequest) {
      const key = routeKey(request);
      running.add(key);
      let route: Route | null = null; // a failure is stored as "no route", so the user can add a time
      try {
        route = await routeProvider.getRoute(request);
      } catch {}
      running.delete(key);
      set((state) => ({ routes: { ...state.routes, [key]: route } }));
    }

    function requestMissingRoutes() {
      const { trip, routes } = get();
      if (!trip) return;
      for (const { time } of tripLegs(trip, routes).flat()) {
        if (time.kind === "loading" && !running.has(routeKey(time.request))) void requestRoute(time.request);
      }
    }

    function openTrip(): TripDoc {
      const { trip } = get();
      if (!trip) throw new Error("No trip is open");
      return trip;
    }

    const save = (trip: TripDoc) => (storage.save(trip) ? "saved" : "failed");

    function show(trip: TripDoc, past: TripDoc[], customTravelRemoved = false) {
      set({ trip, past, customTravelRemoved, saveStatus: save(trip) });
      requestMissingRoutes();
    }

    function commit(change: (trip: TripDoc) => TripDoc, isMove = false) {
      const trip = openTrip();
      const next = change(trip);
      if (next === trip) return;
      const customTravelRemoved = isMove && commuteCount(next) < commuteCount(trip);
      show(next, [...get().past, trip].slice(-MAX_UNDO_STEPS), customTravelRemoved);
    }

    // A move never adds a custom commute, so a lower count means it removed one.
    const commitMove = (change: (trip: TripDoc) => TripDoc) => commit(change, true);

    /** For the checklist and notes, which undo leaves alone. */
    function commitWithoutUndo(change: (trip: TripDoc) => TripDoc) {
      const trip = openTrip();
      const next = change(trip);
      if (next !== trip) set({ trip: next, saveStatus: save(next) });
    }

    return {
      trip: null,
      past: [],
      routes: {},
      loadStatus: "pending",
      saveStatus: "idle",
      customTravelRemoved: false,

      load() {
        if (get().loadStatus !== "pending") return;
        const result = storage.load();
        if (result.kind === "loaded") {
          set({ trip: result.trip, loadStatus: "ready", saveStatus: "saved" });
          requestMissingRoutes();
        } else {
          set({ loadStatus: result.kind === "invalid" ? "invalid" : "ready" });
        }
      },
      createTrip(input) {
        const trip = createTrip(input, createId);
        set({ loadStatus: "ready" });
        show(trip, []);
      },
      undo() {
        const { trip, past } = get();
        const previous = past.at(-1);
        if (!trip || !previous) return;
        show({ ...previous, checklist: trip.checklist, notes: trip.notes }, past.slice(0, -1));
      },
      dismissCustomTravelRemoved: () => set({ customTravelRemoved: false }),

      renameTrip: (title) => commit((trip) => renameTrip(trip, title)),
      addStop(position, details) {
        const stopId = createId();
        commit((trip) => stops.addStop(trip, position, details, () => stopId));
        return stopId;
      },
      updateStop: (stopId, details) => commit((trip) => stops.updateStop(trip, stopId, details)),
      deleteStop: (stopId) => commit((trip) => stops.deleteStop(trip, stopId)),
      moveStop: (stopId, position) => commitMove((trip) => stops.moveStop(trip, stopId, position)),
      moveStopUp: (stopId) => commitMove((trip) => stops.moveStopUp(trip, stopId)),
      moveStopDown: (stopId) => commitMove((trip) => stops.moveStopDown(trip, stopId)),
      confirmStay: (stopId) => commit((trip) => stops.confirmStay(trip, stopId)),
      addPreviousHotel: (dayId) => commit((trip) => addPreviousHotel(trip, dayId, createId)),
      setCommute: (fromStopId, toStopId, commute) =>
        commit((trip) => setCommute(trip, fromStopId, toStopId, commute)),
      changeTripDates({ startDate, dayCount }, options) {
        const result = changeTripLength(openTrip(), dayCount, createId, options);
        if (!result.ok) return result;
        const trip = setStartDate(result.trip, startDate);
        commit(() => trip);
        return { ok: true, trip };
      },

      setItemDone: (itemId, done) => commitWithoutUndo((trip) => checklist.setItemDone(trip, itemId, done)),
      addChecklistItem(item) {
        const itemId = createId();
        commitWithoutUndo((trip) => checklist.addChecklistItem(trip, item, () => itemId));
        return itemId;
      },
      removeChecklistItem: (itemId) => commitWithoutUndo((trip) => checklist.removeChecklistItem(trip, itemId)),
      resetChecklist: () => commitWithoutUndo((trip) => checklist.resetChecklist(trip, createId)),
      setNotes: (notes) => commitWithoutUndo((trip) => setNotes(trip, notes)),
    };
  });
}
