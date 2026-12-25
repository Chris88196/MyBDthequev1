import type { BookPart } from '@/features/catalog/missing';
import type { CatalogService } from '@/features/catalog/services/catalogService';
import type { FoundParts } from '@/services/lookup/bookLookup';
import type { SeriesFacts } from '@/services/lookup/seriesLookup';
import type { SeriesSummary } from '@/types/catalog';

export interface UpdateReport {
  id: string;
  title: string;
  /** `retry` : une source n'a pas répondu, un nouvel essai peut aboutir. */
  outcome: 'updated' | 'unchanged' | 'retry';
  text: string;
  /** Quelque chose a été ajouté, même si une source manquait. */
  gained?: boolean;
}

export interface Sources {
  findMissing: (isbn: string, needsCover: boolean) => Promise<FoundParts>;
  findSeries: (name: string, needsPicture: boolean) => Promise<SeriesFacts>;
}

const PARTS: Record<BookPart, string> = {
  authors: 'auteur', publisher: 'éditeur', year: 'année', summary: 'résumé', series: 'série', volume: 'tome', cover: 'couverture',
};
const NO_ANSWER = 'Une source n’a pas répondu';

/** Complète une œuvre d'après son ISBN. null si elle a été supprimée entre-temps. */
export async function updateBook(
  id: string, catalog: Pick<CatalogService, 'get' | 'fillMissing' | 'addCover'>, { findMissing }: Pick<Sources, 'findMissing'>,
): Promise<UpdateReport | null> {
  const book = await catalog.get(id);
  if (!book) return null;
  const { title, isbn } = book;
  if (!isbn) return { id, title, outcome: 'unchanged', text: 'Pas d’ISBN : recherche impossible' };
  const found = await findMissing(isbn, !book.cover);
  const filled = found.book ? await catalog.fillMissing(id, found.book) : [];
  if (!filled) return null;
  if (found.coverUri && !(await catalog.get(id))?.cover) {
    await catalog.addCover(id, found.coverUri);
    filled.push('cover');
  }
  const added = filled.length ? `Ajouté : ${filled.map((part) => PARTS[part]).join(', ')}` : null;
  if (found.incomplete) return { id, title, outcome: 'retry', text: added ? `${added}. ${NO_ANSWER}` : NO_ANSWER, gained: added !== null };
  return added ? { id, title, outcome: 'updated', text: added, gained: true } : { id, title, outcome: 'unchanged', text: 'Rien de nouveau' };
}

/** Cherche la vignette et le nombre d'albums d'une série. */
export async function updateOneSeries(
  { id, name, picture, total: known, totalIsManual: manual }: SeriesSummary,
  catalog: Pick<CatalogService, 'setSeriesFacts' | 'addSeriesPicture'>,
  { findSeries }: Pick<Sources, 'findSeries'>,
): Promise<UpdateReport> {
  const facts = await findSeries(name, !picture);
  // Un minimum ne fait jamais baisser un nombre déjà connu.
  const found = facts.total && facts.atLeast ? Math.max(facts.total, known ?? 0) : facts.total;
  if (found || facts.wikipediaUrl) await catalog.setSeriesFacts(id, { total: found, wikipediaUrl: facts.wikipediaUrl });
  if (facts.pictureUri) await catalog.addSeriesPicture(id, facts.pictureUri);

  const total = manual ? known : found ?? known;
  const count = total === null ? 'Nombre d’albums introuvable' : `${total} album${total > 1 ? 's' : ''}${manual ? ' (corrigé à la main)' : ''}`;
  const text = `${count}, ${facts.pictureUri ? 'vignette ajoutée' : picture ? 'vignette gardée' : 'aucune vignette trouvée'}`;
  // Le nombre de la BnF est provisoire quand Wikipédia n'a pas répondu.
  const gained = (!manual && found !== null && found !== known) || facts.pictureUri !== null;
  if (facts.incomplete && !manual) return { id, title: name, outcome: 'retry', text: total === null ? NO_ANSWER : `${text}. ${NO_ANSWER}`, gained };
  return { id, title: name, outcome: gained ? 'updated' : 'unchanged', text, gained };
}
