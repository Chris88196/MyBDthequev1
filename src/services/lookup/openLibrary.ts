import { parseIsbn, toIsbn13 } from '@/services/isbn/isbn';

import { toVolume, toYear } from './bnf';
import { splitTitle } from './splitTitle';
import type { Candidate, FoundBook } from './types';

export const openLibraryUrl = (isbn: string) =>
  `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=details`;

/** `default=false` : erreur 404 au lieu d'une image vide quand la couverture manque. */
export const openLibraryCover = (kind: 'id' | 'isbn', value: string | number) =>
  `https://covers.openlibrary.org/b/${kind}/${value}-L.jpg?default=false`;

export function parseOpenLibrary(json: unknown): FoundBook | null {
  const details = (Object.values((json ?? {}) as Record<string, any>)[0] as any)?.details;
  const title = text(details?.title);
  if (!title) return null;
  // Forme habituelle : « Astérix (1) ».
  const series = text(details.series?.[0]);
  const numbered = series ? /^(.*?)\s*\((\d{1,4})\)$/.exec(series) : null;
  const cover = (details.covers ?? []).find((id: unknown) => typeof id === 'number' && id > 0);
  return {
    title,
    series: numbered?.[1] || series,
    volume: numbered ? toVolume(numbered[2]!) : null,
    authors: (details.authors ?? []).map((author: any) => text(author?.name)).filter(Boolean),
    publisher: text(details.publishers?.[0]),
    year: toYear(String(details.publish_date ?? '')),
    summary: text(details.description?.value ?? details.description),
    coverUrls: cover ? [openLibraryCover('id', cover)] : [],
  };
}

const SEARCH_FIELDS = ['key', 'title', 'author_name', 'editions',
  ...['title', 'isbn', 'publish_date', 'publisher', 'language', 'cover_i'].map((name) => `editions.${name}`)].join();

/** Une édition par œuvre, en français de préférence. */
export const openLibrarySearchUrl = (query: string, frenchOnly: boolean) =>
  `https://openlibrary.org/search.json?limit=30&lang=fr&fields=${SEARCH_FIELDS}` +
  `&q=${encodeURIComponent(frenchOnly ? `${query} language:fre` : query)}`;

export function parseOpenLibrarySearch(json: any, frenchOnly: boolean): Candidate[] {
  return (json?.docs ?? []).flatMap((work: any): Candidate[] => {
    const edition = work?.editions?.docs?.[0];
    const isbn = (edition?.isbn ?? []).map((value: unknown) => parseIsbn(String(value))).find((value: string | null) => value !== null);
    const title = text(edition?.title);
    if (!isbn || !title) return [];
    const isbn13 = toIsbn13(isbn);
    // La langue indiquée est parfois absente ou fausse : l'ISBN doit aussi être francophone.
    const languages: string[] = edition.language ?? [];
    if (frenchOnly && !(/^(?:9782|97910)/.test(isbn13) && (!languages.length || languages.includes('fre')))) return [];
    const authors = (work.author_name ?? []).map(text).filter(Boolean);
    return [{
      ...splitTitle(title),
      authors,
      publisher: text(edition.publisher?.[0]),
      year: toYear(String(edition.publish_date?.[0] ?? '')),
      coverUrls: edition.cover_i > 0 ? [openLibraryCover('id', edition.cover_i)] : [],
      isbn: isbn13,
      searchable: [title, text(work.title), ...authors].join(' '),
    }];
  });
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().normalize('NFC') : null);
