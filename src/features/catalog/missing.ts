import { seriesKey } from '@/services/lookup/seriesName';
import type { LookupResult } from '@/services/lookup/types';
import type { BookInput } from '@/types/catalog';

export type BookPart = 'authors' | 'publisher' | 'year' | 'summary' | 'series' | 'volume' | 'cover';

/**
 * Complète une fiche sans jamais remplacer ce qui y est déjà. `knownSeries` évite de créer « Une aventure
 * d'Astérix » à côté de « Astérix ».
 */
export function fillGaps<B extends BookInput>(current: B, found: LookupResult['book'], knownSeries: string[]): { book: B; filled: BookPart[] } {
  const book = { ...current };
  const filled: BookPart[] = [];
  if (!book.authors.length && found.authors.length) {
    book.authors = found.authors;
    filled.push('authors');
  }
  if (!book.publisher && found.publisher) {
    book.publisher = found.publisher;
    filled.push('publisher');
  }
  if (book.year === null && found.year !== null) {
    book.year = found.year;
    filled.push('year');
  }
  if (!book.summary && found.summary) {
    book.summary = found.summary;
    filled.push('summary');
  }
  if (found.series) {
    const key = seriesKey(found.series);
    if (!book.series) {
      book.series = knownSeries.find((name) => seriesKey(name) === key) ?? found.series;
      book.volume = found.volume;
      filled.push('series');
      if (found.volume !== null) filled.push('volume');
    } else if (book.volume === null && found.volume !== null && seriesKey(book.series) === key) {
      // Le tome d'une autre série n'aurait pas de sens.
      book.volume = found.volume;
      filled.push('volume');
    }
  }
  return { book, filled };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Enregistre une saisie faite à partir de `opened` alors que la fiche a pu changer depuis : seuls les champs
 * modifiés à la main remplacent ceux de `current`.
 */
export function mergeEdit(edited: BookInput, opened: BookInput, current: BookInput): BookInput {
  const pick = <K extends keyof BookInput>(key: K) => (same(edited[key], opened[key]) ? current[key] : edited[key]);
  // Série et tome vont ensemble.
  const place = same([edited.series, edited.volume], [opened.series, opened.volume]) ? current : edited;
  return {
    collectionId: pick('collectionId'), title: pick('title'), series: place.series, volume: place.volume, authors: pick('authors'),
    publisher: pick('publisher'), year: pick('year'), isbn: pick('isbn'), summary: pick('summary'),
  };
}
