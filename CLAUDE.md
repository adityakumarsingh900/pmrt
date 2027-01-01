# Itinerary Studio: MVP

## Goal
Turn trip planning into a visual drag-and-drop board that automatically builds a trip dashboard. The user enters places. Travel times, stays, totals and the dashboard are derived.

When a feature adds typing or decisions for the user, prefer a sensible default they can edit. Planning, the dashboard and printing never need a login.

## Stack
- Next.js (latest stable, App Router), TypeScript strict, Tailwind CSS
- dnd-kit for drag and drop
- Zustand for trip state, Zod for validation
- Google Places API (New): autocomplete, place details, photos
- Google Routes API: duration, distance, route line
- Google Maps JavaScript API: dashboard map
- Supabase (Postgres, Auth): only from Phase 4
- Vitest for unit tests, Playwright for the main flow
- Keep `src/core` free of React, Next.js and browser APIs so a later Expo app can reuse it.

## Screens

### 1. Home
- Large photo banner with a short explanation of the app and one form: destination, start date (optional), number of days (1 to 30).
- The start date is pre-filled with tomorrow and can be cleared. The form rejects past dates, but a saved trip still opens after its start date has passed.
- Destination cards with photos sit below the form. Choosing one fills in the destination.
- Destination autocomplete shows a photo thumbnail and a location preview after selection.
- Submitting opens the planner. Target: planning within 10 seconds.
- If a trip is already saved on this device, offer "Continue planning".

### 2. Planner
Header: editable trip name, destination, total days, and a Planner / Dashboard switch. Both views read the same trip state.

**Desktop: horizontal day boards**
- Sticky left column: date, weekday, Stay Indicator. See "Trips without a start date".
- Place cards reuse the shared photo card from Home.
- Each day is a left-to-right row of place cards.
- Drag to reorder within a day or move to another day.
- An inline `+` between cards, and at both ends, inserts a stop there.
- Long rows scroll horizontally. The page itself does not.

**Mobile: vertical timeline**
- Cards stack vertically with Move up, Move down and Delete buttons.
- Move up on a day's first card moves it to the end of the previous day. Move down on a day's last card moves it to the start of the next day.
- Thumb-friendly `+ Add stop` bars. Tap a card to edit it.

**Pop-ups**
1. **Place search and preview.** Results are biased towards the destination, never restricted to it, because trips cross regions. Preview shows photo, editable display name, address. A custom text-only card (no Google place) is also allowed, and any card can hold a note.
2. **Commute customizer.** From → To card. Pick Drive, Transit, Walk or Bike and recalculate. Or type a custom label such as "Overnight ferry", with an optional duration.
3. **Delete confirmation.** Shown before any card is removed.

### 3. Dashboard
Read-only view derived from the trip. No extra data entry, except the checklist and trip notes.

Desktop order:
1. Header: trip name, dates, Print / PDF button.
2. Stat strip: days / nights, stays, stops, total travel time.
3. "Needs a look" strip, only when there is something to fix: nights without a hotel, packed days, legs without a time. Each item opens that day in the planner.
4. Stay timeline: one bar across the whole trip. Each stay's width is proportional to its nights. Below it, a card per stay: name, address, day range, nights, "Next: [name]".
5. Two columns. Left, wide: day-by-day journey. Right, sticky: map. Selecting a day focuses its route on the map. "All days" is the default, with one colour per day.
6. Packing checklist and trip notes, side by side.

Mobile order: header, stats, needs a look, stays, map, days, checklist, notes.

Each day in the journey shows: date, pace badge, total travel time, stop chips with photos, connecting commute times, tonight's stay.

## Rules

### No clock times
Never show arrival times, departure times, start times or time spent at a place. Time appears only as travel duration: on connectors and in travel totals.

### Trips without a start date
- Days are called Day 1, Day 2 and so on, on every screen and in print. Show no dates or weekdays.
- Everything else works the same: stays, nights, travel times and totals.
- The start date can be added, changed or cleared later from the planner header.

### Smart Stay
- The last place on a day is that night's stay.
- A day with no places keeps the most recent earlier stay.
- The final day has no night. Show "Trip ends". Nights = days - 1.
- If the last place is not lodging, still treat it as the stay, but show a quiet hint in the Stay Indicator with two actions:
  - "Back to [previous hotel]": adds that hotel as the day's last card. Shown only if an earlier lodging exists. Not shown when the nearest earlier lodging is a custom card.
  - "I'm staying here": dismisses the hint for that card.
- A night counts as having no hotel when it has no stay at all, or when its hint is unresolved. Unresolved nights are excluded from the stay count and shown as a gap in the stay timeline.
- Merge consecutive nights with the same `placeId` into one stay. For custom cards, compare the stop id. Returning to a hotel after staying elsewhere is a separate block, but the stay count counts distinct places.

### Connectors
- Same day: between neighbouring cards, the travel mode and time above the line and the distance below it. Hover shows the route. A click or tap also offers to change the travel or insert a place.
- Between days, `DAY COMMUTE`: from the last place of the most recent earlier day that has places, to today's first place. It counts in today's totals.
- The first place of the trip has no connector before it.
- Hide the time when both ends are the same place.
- Default mode is Drive.
- If a leg has no route, or touches a custom text-only card, show "Add travel time", which opens the commute customizer.
- A custom label without a duration is shown, but its time is excluded from totals. Mark that total as partial.
- A custom commute belongs to one specific from → to pair. If a drag breaks the pair, remove the customization. Undo must restore it.

### Pace badge
From travel minutes and stop count, both for that day. Keep thresholds in one constants file.
- Packed: over 300 minutes of travel, or over 6 stops
- Easy: up to 120 minutes of travel and up to 3 stops
- Balanced: everything else
- No badge on a day without stops

### Changing trip length
Reducing days must not silently delete places. Offer to move them to the new last day, or cancel.

### Checklist defaults
Reset asks for confirmation. Progress = checked / total, and 0% when the list is empty.
- Documents: ID or passport, Tickets and bookings
- Electronics: Phone charger, Power bank
- Finance: Cash, Cards
- Clothing: Weather-ready clothes, Comfortable shoes
- Health: Personal medicines, First-aid kit
- Essentials: Water bottle, Toiletries

### Print / PDF
Use a print stylesheet and `window.print()`. No PDF library. Print the stats, stays, days, checklist and notes. Leave out the interactive map, buttons and navigation. Do not split a day across pages when it fits on one.

## Data model
One JSON document per trip. localStorage and Postgres use the same shape.

```ts
type Stop = {
  id: string;
  placeId?: string;        // absent for custom text-only cards
  label: string;
  note?: string;
  isLodging?: boolean;
  stayConfirmed?: boolean; // user chose "I'm staying here"
};
type Commute = {
  mode: 'DRIVE' | 'TRANSIT' | 'WALK' | 'BICYCLE';
  customLabel?: string;
  customMinutes?: number;
};
type Day = { id: string; stops: Stop[] };
type ChecklistItem = { id: string; category: string; label: string; done: boolean };
type TripDoc = {
  version: 1;
  title: string;
  destination: { placeId: string; label: string };
  startDate?: string; // YYYY-MM-DD, a local date with no time zone; absent when the user left it empty
  days: Day[];
  commutes: Record<string, Commute>; // key: `${fromStopId}:${toStopId}`, only when customized
  checklist: ChecklistItem[];
  notes: string;
};
```

- Derive, never store: dates of each day, stays, nights, stats, pace, travel times.
- Fetch addresses, photos and coordinates by `placeId`. Do not put them in the document.
- Validate with Zod whenever a document is loaded or saved.
- Autosave locally and show "Saved on this device".

## Google API rules
- Call Places and Routes only through server routes, with a server key and rate limits. The map uses a separate browser key restricted by domain and API.
- Autocomplete: debounce 300 ms, minimum 3 characters, session tokens.
- Use minimal field masks. Request photos at the size shown, and lazy-load them.
- Routes: one request per leg. Keep results in memory for the session, keyed by from, to and mode. Direction matters.
- After a drag, fetch only new legs. Show loading in that connector only.
- Transit and bike coverage varies by region. "No route" is a normal state, not an error.
- An API failure must never block editing.
- Show the required Google and photo attributions. Before launch, check the current Google Maps Platform terms on storing, displaying and printing data.
- Tests use fake providers. They never call Google.

## Sharing and accounts (Phase 4)
- Login is needed only to save to an account, share or fork. A guest trip is kept through login.
- Table `trips`: `id`, `owner_id`, `doc jsonb`, `visibility` (`private` | `link`), `share_slug` (random, unique, unguessable), `forked_from`, `created_at`, `updated_at`.
- Row Level Security: owners access only their own trips. Load shared trips on the server by slug, only when visibility is `link`.
- The shared page hides trip notes, the checklist and the owner's email. Card notes and stays are visible, so tell the owner before sharing.
- A fork is an independent private copy with the itinerary, empty trip notes and a default checklist.
- Never commit `.env.local`. Keep `.env.example` updated with names only.

## Not in the MVP
Turn-by-turn navigation, clock schedules, live collaboration, comments, expenses, hotel booking, AI suggestions, offline maps, native apps. Do not add these without being asked.

## Build order
One phase at a time. At the end of each phase run type-check, lint and tests, summarise what changed, then stop for review.

1. **Home and planner with fake data.** Form, day boards, mobile timeline, drag and drop, all three pop-ups, Smart Stay, connectors, undo, local autosave. Rules live in `src/core` with unit tests.
   Done when: moving a card between days updates connectors, day commutes and stays, and a refresh keeps the trip.
2. **Dashboard with fake data.** Every section except the live map, plus print.
   Done when: planner edits show in the dashboard immediately, and the print preview is clean.
3. **Real Google data.** Autocomplete, photos, commutes, map.
   Done when: a drag requests only new legs, and API failures leave the planner usable.
4. **Accounts, share and fork.**
   Done when: a logged-out visitor can view, log in, fork and edit without changing the original, and a test proves private trips stay private.
5. **Polish and launch.** Keyboard drag, empty and error states, link previews, deployment, and basic events: trip created, 3+ places added, dashboard opened, printed, shared, forked.

## Working rules
- Ask before adding a dependency not listed in Stack.
- Prefer small components and plain functions over abstractions.
- Any change to a rule above needs a unit test.
