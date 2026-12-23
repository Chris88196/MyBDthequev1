import type { BookInput, SeriesSummary } from '@/types/catalog';

export const seriesLabel = ({ series, volume }: Pick<BookInput, 'series' | 'volume'>) =>
  series && (volume === null ? series : `${series}, tome ${volume}`);

/**
 * Part des albums possédés, hors-séries exclus ; null si le nombre d'albums est inconnu. Un tome possédé
 * au-delà du nombre trouvé en ligne prouve que celui-ci est dépassé.
 */
export function seriesProgress({ volumes, total }: Pick<SeriesSummary, 'volumes' | 'total'>) {
  if (!total) return null;
  const numbered = volumes.filter((volume) => volume > 0);
  const real = Math.max(total, ...numbered);
  // Arrondi vers le bas : 100 % seulement si la série est complète, et 0 % seulement si elle est vide.
  const percent = numbered.length ? Math.max(1, Math.floor((numbered.length / real) * 100)) : 0;
  return { owned: numbered.length, total: real, percent };
}

/**
 * Tomes absents, regroupés : « 2, 4 à 6 ». Va jusqu'au dernier paru s'il est connu, sinon jusqu'au plus
 * grand possédé. Vide s'il n'en manque aucun.
 */
export function missingVolumes(owned: number[], total: number | null = null): string {
  const gaps: string[] = [];
  let expected = 1;
  const end = total === null ? [] : [Math.max(total, ...owned) + 1];
  for (const volume of [...owned, ...end].sort((a, b) => a - b)) {
    if (volume > expected) {
      const last = volume - 1;
      gaps.push(last === expected ? `${last}` : last === expected + 1 ? `${expected}, ${last}` : `${expected} à ${last}`);
    }
    expected = Math.max(expected, volume + 1);
  }
  return gaps.join(', ');
}
