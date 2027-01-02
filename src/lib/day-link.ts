const PREFIX = "day-";

/** The id of a day's heading on the planner. Never use it on another page: Next.js keeps hidden pages in the document. */
export function dayElementId(dayId: string): string {
  return `${PREFIX}${dayId}`;
}

/** Opens the planner at a day. */
export function dayHref(dayId: string): string {
  return `/planner#${PREFIX}${encodeURIComponent(dayId)}`;
}

/** Takes text such as "#day-abc". Returns undefined when it does not name a day. */
export function dayIdFromHash(hash: string): string | undefined {
  const start = `#${PREFIX}`;
  if (!hash.startsWith(start)) return undefined;
  try {
    return decodeURIComponent(hash.slice(start.length)) || undefined;
  } catch {
    return undefined; // Such as "%" without two digits after it.
  }
}
