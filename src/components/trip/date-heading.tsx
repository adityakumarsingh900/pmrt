import { dayParts, formatDay } from "@/lib/format-date";

type DateHeadingProps = {
  id: string;
  /** Shown when there is no date, such as "Day 1". */
  name: string;
  /** YYYY-MM-DD, absent when the trip has no start date. */
  date?: string;
  as?: "h2" | "h3";
  /** -1 lets code move focus to the heading. */
  tabIndex?: number;
};

export function DateHeading({ id, name, date, as: Heading = "h2", tabIndex }: DateHeadingProps) {
  if (!date) {
    return (
      <Heading id={id} tabIndex={tabIndex} className="text-32 font-semibold">
        {name}
      </Heading>
    );
  }

  const { weekday, day, month } = dayParts(date);
  return (
    <Heading
      id={id}
      tabIndex={tabIndex}
      // The visible order, "16 Saturday January", reads badly aloud.
      aria-label={formatDay(date)}
      className="flex items-center gap-2.5 text-14 font-semibold"
    >
      <span className="text-32">{day}</span>
      <span>
        <span className="block">{weekday}</span>
        <span className="block font-normal text-ink-soft">{month}</span>
      </span>
    </Heading>
  );
}
