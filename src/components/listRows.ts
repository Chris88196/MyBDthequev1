import type { ListSection } from '@/types/catalog';

/** Multiple de tous les nombres de colonnes possibles : les lignes de la grille restent entières. */
export const PAGE = 60;

export type ListRow<T> = { key: string } & ({ kind: 'header'; label: string } | { kind: 'items'; items: T[] });

/** Début de page le plus proche avant `position`, compté depuis le début de sa section. */
export function alignStart(sections: ListSection[], position: number): number {
  let offset = 0;
  for (const { count } of sections) {
    if (position < offset + count) return offset + Math.floor((position - offset) / PAGE) * PAGE;
    offset += count;
  }
  return 0;
}

/** Position du premier élément d'une section ; null si elle n'existe pas. */
export function startOf(sections: ListSection[], label: string): number | null {
  let offset = 0;
  for (const section of sections) {
    if (section.label === label) return offset;
    offset += section.count;
  }
  return null;
}

/** Titres de section et lignes de `columns` éléments, pour les éléments placés à partir de `from`. */
export function toRows<T>(sections: ListSection[], items: T[], from: number, columns: number): ListRow<T>[] {
  const rows: ListRow<T>[] = [];
  let offset = 0;
  for (const { label, count } of sections) {
    const first = Math.max(from, offset);
    const end = Math.min(from + items.length, offset + count);
    if (first < end) {
      if (first === offset && label) rows.push({ key: `titre-${label}`, kind: 'header', label });
      for (let i = first; i < end; i += columns) {
        rows.push({ key: `${label}-${i - offset}`, kind: 'items', items: items.slice(i - from, Math.min(i + columns, end) - from) });
      }
    }
    offset += count;
  }
  return rows;
}

export interface IndexEntry {
  label: string;
  /** Section à atteindre ; null si aucun élément ne commence par cette lettre. */
  target: string | null;
}

const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
/** Au-delà, les années ne tiennent plus dans la barre : elle montre les décennies. */
const MAX_YEARS = 18;

/** Repères de la barre d'accès rapide, dans l'ordre de la liste. Vide si la liste n'est pas découpée. */
export function indexEntries(sections: ListSection[]): IndexEntry[] {
  const labels = sections.map(({ label }) => label).filter(Boolean);
  // Les notes, « 5 ★ » à « 0 ★ », se présentent comme des années.
  const years = labels.filter((label) => /^\d+( ★)?$/.test(label));
  if (years.length) {
    if (years.length <= MAX_YEARS) return years.map((year) => ({ label: year, target: year }));
    const decades = new Map<string, string>();
    for (const year of years) {
      const decade = `${year.slice(0, -1)}0`;
      if (!decades.has(decade)) decades.set(decade, year);
    }
    return [...decades].map(([label, target]) => ({ label, target }));
  }
  const present = LETTERS.filter((letter) => labels.includes(letter));
  if (!present.length) return [];
  const reversed = present.length > 1 && labels.indexOf(present[0]!) > labels.indexOf(present[1]!);
  const entries = LETTERS.map((letter) => ({ label: letter, target: labels.includes(letter) ? letter : null }));
  return reversed ? entries.reverse() : entries;
}
