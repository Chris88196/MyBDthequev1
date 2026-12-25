import { toIsbn13 } from '@/services/isbn/isbn';
import type { StoredWork } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

/**
 * Écarte ce que la collection contient déjà, et les répétitions du fichier : même ISBN ou, si l'une des deux œuvres
 * n'en a pas, mêmes titre, série et tome. Deux ISBN différents sont deux éditions.
 */
export function planImport(incoming: StoredWork[], existing: StoredWork[]): { additions: StoredWork[]; duplicates: number } {
  const isbns = new Set<string>();
  /** Par titre, série et tome : vrai si l'une de ces œuvres n'a pas d'ISBN. */
  const names = new Map<string, boolean>();
  const nameOf = ({ title, series, volume }: StoredWork) => JSON.stringify([normalizeText(title), normalizeText(series ?? ''), volume]);
  const remember = (work: StoredWork) => {
    if (work.isbn) isbns.add(toIsbn13(work.isbn));
    const name = nameOf(work);
    names.set(name, !work.isbn || (names.get(name) ?? false));
  };
  existing.forEach(remember);
  const additions = incoming.filter((work) => {
    const sameName = names.get(nameOf(work));
    const known = work.isbn ? isbns.has(toIsbn13(work.isbn)) || sameName === true : sameName !== undefined;
    if (!known) remember(work);
    return !known;
  });
  return { additions, duplicates: incoming.length - additions.length };
}
