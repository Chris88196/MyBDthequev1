import type { BookInput } from '@/types/catalog';

export const seriesLabel = ({ series, volume }: Pick<BookInput, 'series' | 'volume'>) =>
  series && (volume === null ? series : `${series}, tome ${volume}`);

/** Tomes absents entre le 1 et le plus grand possédé, regroupés : « 2, 4 à 6 ». Vide s'il n'en manque aucun. */
export function missingVolumes(owned: number[]): string {
  const gaps: string[] = [];
  let expected = 1;
  for (const volume of [...owned].sort((a, b) => a - b)) {
    if (volume > expected) {
      const last = volume - 1;
      gaps.push(last === expected ? `${last}` : last === expected + 1 ? `${expected}, ${last}` : `${expected} à ${last}`);
    }
    expected = Math.max(expected, volume + 1);
  }
  return gaps.join(', ');
}
