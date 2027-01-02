/** The word that follows a count, such as "day" after 1 and "nights" after 0 or 4. */
export function unitFor(count: number, unit: "day" | "night"): string {
  return count === 1 ? unit : `${unit}s`;
}

/** Returns text such as "1 travel time is missing" or "3 travel times are missing". */
export function formatMissingTimes(count: number): string {
  return count === 1 ? "1 travel time is missing" : `${count} travel times are missing`;
}
