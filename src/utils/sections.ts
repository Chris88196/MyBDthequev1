import type { CollectionQuery, ListSection } from '@/types/catalog';

/** Après Z : écritures non latines. */
export const OTHERS = 'Autres';

/** Titre de la section de ce qui n'a pas la valeur du tri, toujours à la fin. */
export const UNTITLED: Record<Exclude<CollectionQuery['sort'], 'ADDED_AT'>, string> = {
  TITLE: 'Sans titre', SERIES: 'Sans série', AUTHOR: 'Sans auteur', YEAR: 'Sans année', RATING: 'Sans note',
};

/** Lettre d'un texte sans accents ; « # » réunit chiffres et symboles. */
export const letterOf = (key: string): string => (key < 'a' ? '#' : key[0]! <= 'z' ? key[0]!.toUpperCase() : OTHERS);

const rank = (label: string) => (label === '#' ? '' : label === OTHERS ? '~' : label);

/** Range les sections dans l'ordre de la liste, en réunissant celles de même nom. */
export function orderSections(rows: { label: string | number | null; count: number }[], untitled: string, down: boolean): ListSection[] {
  const counts = new Map<string, number>();
  let without = 0;
  for (const { label, count } of rows) {
    if (label === null) without += count;
    else counts.set(String(label), (counts.get(String(label)) ?? 0) + count);
  }
  const sections = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => (rank(a.label) < rank(b.label) ? -1 : 1));
  if (down) sections.reverse();
  return without ? [...sections, { label: untitled, count: without }] : sections;
}
