/** Takes whole minutes and returns text such as "25 min", "1 hr" or "1 hr 5 min". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

/** Returns text such as "850 m", "8.2 km" or "412 km". */
export function formatDistance(meters: number): string {
  // Each limit checks the rounded value, so 995 m is "1 km" and not "1000 m".
  const roundedMeters = Math.round(meters / 10) * 10;
  if (roundedMeters < 1000) return `${roundedMeters} m`;
  const kilometers = Math.round(meters / 100) / 10;
  return `${kilometers < 100 ? kilometers : Math.round(meters / 1000)} km`;
}
