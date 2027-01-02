import { addDays } from "@/core/dates";
import type { StayBlock } from "@/core/stay-blocks";
import { dayParts, formatStayRange } from "@/lib/format-date";
import { unitFor } from "@/lib/format-stats";

type StayBarProps = {
  blocks: StayBlock[];
  /** YYYY-MM-DD, absent when the trip has no start date. */
  startDate?: string;
};

const LONG_TRIP_NIGHTS = 14;
// An outline on paper, because browsers leave out background colours there.
const STAY_ON_PAPER = "print:border-[1.5px] print:border-ink print:bg-transparent print:text-ink";
const STAY_COLOURS = ["bg-accent", "bg-accent-light"];

/** One column per night, so each block is as wide as its nights. Text shows only in blocks with room for it. */
export function StayBar({ blocks, startDate }: StayBarProps) {
  const nights = blocks.reduce((sum, block) => sum + block.nights, 0);
  const stays = blocks.filter((block) => block.kind === "stay");

  return (
    <ol
      aria-label="Nights"
      className={`grid print:break-inside-avoid ${nights > LONG_TRIP_NIGHTS ? "gap-x-0.5" : "gap-x-1"}`}
      style={{ gridTemplateColumns: `repeat(${nights}, minmax(0, 1fr))` }}
    >
      {blocks.map((block) => {
        const name = block.kind === "stay" ? block.stop.label : "No hotel";
        const length = `${block.nights} ${unitFor(block.nights, "night")}`;
        const look =
          block.kind === "stay"
            ? `text-on-accent ${STAY_COLOURS[stays.indexOf(block) % STAY_COLOURS.length]} ${STAY_ON_PAPER}`
            : "border-[1.5px] border-dashed border-field-line";
        return (
          <li
            key={block.fromDay}
            className="@container relative"
            style={{ gridColumn: `span ${block.nights}` }}
          >
            <span className="sr-only">
              {`${name}, ${formatStayRange(startDate, block.fromDay, block.toDay)}, ${length}`}
            </span>
            <div
              aria-hidden
              className={`flex h-14 flex-col justify-center rounded-[4px] text-14 @min-[68px]:rounded-button @min-[68px]:px-1.5 @min-[120px]:px-3.5 ${look}`}
            >
              <span className="hidden truncate font-semibold @min-[68px]:block">{name}</span>
              <span className="hidden truncate @min-[96px]:block">{length}</span>
            </div>
            <div
              aria-hidden
              className="mt-1.5 hidden truncate text-13 text-ink-soft @min-[68px]:block"
            >
              <StartDay startDate={startDate} index={block.fromDay} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "16 January", "16 Jan" where there is less room, or "Day 1" without a start date. */
function StartDay({ startDate, index }: { startDate?: string; index: number }) {
  if (!startDate) return `Day ${index + 1}`;
  const { day, month } = dayParts(addDays(startDate, index));
  return (
    <>
      {day} <span className="md:@min-[96px]:hidden">{month.slice(0, 3)}</span>
      <span className="hidden md:@min-[96px]:inline">{month}</span>
    </>
  );
}
