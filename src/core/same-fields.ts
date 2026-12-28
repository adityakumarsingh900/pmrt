/** Compares two flat objects. A field set to `undefined` counts as absent. */
export function sameFields(a: object, b: object): boolean {
  const left = new Map(Object.entries(a));
  const right = new Map(Object.entries(b));
  return [...left.keys(), ...right.keys()].every((key) => left.get(key) === right.get(key));
}
