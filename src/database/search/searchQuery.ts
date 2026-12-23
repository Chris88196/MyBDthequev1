import { parseIsbn, toIsbn13 } from '@/services/isbn/isbn';
import { normalizeText } from '@/utils/text';

/** Traduit une saisie libre en requête FTS5 : chaque mot doit commencer un mot de la fiche. */
export function toMatch(search: string): string | null {
  const isbn = parseIsbn(search);
  if (isbn) return `"${toIsbn13(isbn)}"`;
  // Un ISBN partiel tapé avec ses tirets est indexé sans eux.
  const text = /^[\d\s-]*\d-[\d\s-]*$/.test(search) ? search.replace(/[\s-]/g, '') : normalizeText(search);
  const words = text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return words.length ? words.map((word) => `"${word}"*`).join(' ') : null;
}
