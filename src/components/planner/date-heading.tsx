import { dayParts, formatDay } from "@/lib/format-date";

type DateHeadingProps = {
  id: string;
  /** Shown when there is no date, such as "Day 1". */
  name: string;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  date?: string;
};

export function DateHeading({ id, name, date }: DateHeadingProps) {
  if (!date) {
    return (
      <h2 id={id} className="text-32 font-semibold">
        {name}
      </h2>
    );
  }

  const { weekday, day, month } = dayParts(date);
  return (
    <h2
      id={id}
      // The visible order, "16 Saturday January", reads badly aloud.
      aria-label={formatDay(date)}
      className="flex items-center gap-2.5 text-14 font-semibold"
    >
      <span className="text-32">{day}</span>
      <span>
        <span className="block">{weekday}</span>
        <span className="block font-normal text-ink-soft">{month}</span>
      </span>
    </h2>
  );
}
