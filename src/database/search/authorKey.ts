import { normalizeText } from '@/utils/text';

import type { SqlDriver } from '../driver';

/** Font partie du nom : « Van Hamme » est à V, « La Fontaine » à L. « de » et « d' » n'en font pas partie : « de Crécy » est à C. */
const PARTICLES = new Set([
  'van', 'von', 'ver', 'der', 'den', 'ter', 'ten', 'le', 'la', 'du', 'des', 'del', 'della', 'di', 'da', 'dos', 'mac', 'mc', 'el', 'al', 'ben', 'saint', 'st',
]);
const SUFFIXES = new Set(['jr', 'jr.', 'sr', 'sr.', 'ii', 'iii']);

/** Nom de famille puis prénom, sans accents : « René Goscinny » donne « goscinny rene ». Vide sans auteur. */
export function authorKey(name: string): string {
  const words = name.replace(/\([^)]*\)/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return normalizeText(words[0] ?? name);
  // « GOSCINNY René » : les majuscules désignent le nom de famille.
  const isUpper = (word: string) => word.length > 2 && !word.includes('.') && word === word.toUpperCase() && word !== word.toLowerCase();
  const upper = words.filter(isUpper);
  if (upper.length && upper.length < words.length) {
    return normalizeText([...upper, ...words.filter((word) => !isUpper(word))].join(' '));
  }
  const keys = words.map(normalizeText);
  let end = keys.length;
  while (end > 2 && SUFFIXES.has(keys[end - 1]!)) end--;
  let start = end - 1;
  // Au moins un mot reste pour le prénom. « van de Velde » : « de » compte s'il suit une autre particule.
  while (start > 1 && (PARTICLES.has(keys[start - 1]!) || (keys[start - 1] === 'de' && start > 2 && PARTICLES.has(keys[start - 2]!)))) start--;
  const family = keys.slice(start, end).join(' ').replace(/^d['’]/, '');
  return [family, ...keys.slice(0, start), ...keys.slice(end)].join(' ');
}

/** Premier auteur d'une œuvre `w`. */
export const FIRST_AUTHOR = `(SELECT a.display_name FROM work_authors wa JOIN authors a ON a.id = wa.author_id
  WHERE wa.work_id = w.id ORDER BY wa.display_order, a.id LIMIT 1)`;

/** Calcule la clé des œuvres enregistrées avant la version 9 de la base ; sans effet ensuite. */
export async function fillAuthorKeys(db: SqlDriver): Promise<void> {
  const rows = await db.all<{ id: number; name: string | null }>(
    `SELECT d.doc_id AS id, ${FIRST_AUTHOR} AS name FROM search_documents d JOIN editions e ON e.id = d.edition_id
     JOIN works w ON w.id = e.work_id WHERE d.author_key IS NULL`,
  );
  if (!rows.length) return;
  await db.run(
    `UPDATE search_documents SET author_key = j.value ->> 1 FROM json_each(?) j WHERE doc_id = j.value ->> 0`,
    [JSON.stringify(rows.map(({ id, name }) => [id, authorKey(name ?? '')]))],
  );
}
