export function moveItem<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Place d'arrivée d'un élément glissé de `shift` : il dépasse un voisin quand il en couvre la moitié. */
export function dropIndex(heights: number[], from: number, shift: number): number {
  let to = from;
  let left = Math.abs(shift);
  const step = shift < 0 ? -1 : 1;
  while (heights[to + step] !== undefined && left > heights[to + step]! / 2) {
    left -= heights[to + step]!;
    to += step;
  }
  return to;
}
