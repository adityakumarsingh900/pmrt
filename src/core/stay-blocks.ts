import type { DayStay } from "./stays";
import type { Stop } from "./trip";

type Nights = {
  fromDay: number; // index of the first night's day
  toDay: number; // index of the day after the last night, when the traveller leaves
  nights: number; // toDay - fromDay
};

type NextBlock = { kind: "stay"; stop: Stop } | { kind: "gap" };

/** `next` describes the block straight after a stay, and is absent on the last block. */
export type StayBlock = Nights & ({ kind: "stay"; stop: Stop; next?: NextBlock } | { kind: "gap" });

/** Two stops with the same key are the same place. The prefix keeps place ids and stop ids from colliding. */
function placeKey(stop: Stop): string {
  return stop.placeId ? `place:${stop.placeId}` : `stop:${stop.id}`;
}

function isSameBlock(a: NextBlock, b: NextBlock): boolean {
  if (a.kind === "gap" || b.kind === "gap") return a.kind === b.kind;
  return placeKey(a.stop) === placeKey(b.stop);
}

/** Merges the nights from `tripStays` into stays, and gaps for nights without a hotel. */
export function stayBlocks(stays: DayStay[]): StayBlock[] {
  const blocks: StayBlock[] = [];
  stays.forEach((stay, day) => {
    if (stay.kind === "tripEnds") return;
    const night: NextBlock = stay.kind === "stay" && stay.resolved ? { kind: "stay", stop: stay.stop } : { kind: "gap" };
    const last = blocks.at(-1);

    if (last && isSameBlock(last, night)) {
      last.toDay = day + 1;
      last.nights += 1;
      return;
    }
    if (last?.kind === "stay") last.next = night;
    blocks.push({ ...night, fromDay: day, toDay: day + 1, nights: 1 });
  });
  return blocks;
}

/** The number of distinct places stayed at, so returning to a hotel counts once. Gaps do not count. */
export function countStays(blocks: StayBlock[]): number {
  return new Set(blocks.flatMap((block) => (block.kind === "stay" ? [placeKey(block.stop)] : []))).size;
}
