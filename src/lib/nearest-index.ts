/** The index of the centre closest to `x`, the first one on a tie. `-1` when there are no centres. */
export function nearestIndex(x: number, centres: number[]): number {
  let nearest = -1;
  let shortest = Infinity;
  for (const [index, centre] of centres.entries()) {
    const distance = Math.abs(centre - x);
    if (distance < shortest) {
      nearest = index;
      shortest = distance;
    }
  }
  return nearest;
}
