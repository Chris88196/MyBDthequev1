import { XMLParser } from 'fast-xml-parser';

import { parseIsbn, toIsbn10, toIsbn13 } from '@/services/isbn/isbn';

import { clean, toVolume, toYear } from './bnf';
import { splitTitle } from './splitTitle';
import type { Candidate, FoundBook } from './types';

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: true,
  parseTagValue: false,
  isArray: (name) => ['entry', 'creator', 'identifier', 'title', 'publisher'].includes(name),
});

/** Ancien flux public de Google Livres : l'API actuelle refuse les appels sans clé. */
export const googleUrl = (isbn: string) => `https://www.google.com/books/feeds/volumes?q=isbn:${isbn}`;
/** Même flux à une autre adresse : le premier refuse parfois une demande sans raison. */
export const googleBackupUrl = (isbn: string) => `https://books.google.com/books/feeds/volumes?q=isbn:${isbn}`;

export function parseGoogle(xml: string, isbn: string): FoundBook | null {
  const entries: any[] = parser.parse(xml)?.feed?.entry ?? [];
  // La recherche peut proposer un livre voisin : seul celui qui porte cet ISBN est gardé.
  const entry = entries.find((item) => (item.identifier ?? []).some((id: unknown) => id === `ISBN:${isbn}` || id === `ISBN:${toIsbn10(isbn)}`));
  const title = text(entry?.title?.[0]);
  if (!title) return null;
  const numbered = /^(.+?)[\s,:-]+tome\s+(\d{1,4})$/i.exec(title);
  return {
    title,
    series: numbered?.[1] ?? null,
    volume: numbered ? toVolume(numbered[2]!) : null,
    authors: [...new Set<string>((entry.creator ?? []).map(text).filter(Boolean))],
    publisher: text(entry.publisher?.[0]),
    year: toYear(String(entry.date ?? '')),
    summary: text(entry.description),
    coverUrls: [],
  };
}

export const googleSearchUrl = (query: string, frenchOnly: boolean) =>
  `https://www.google.com/books/feeds/volumes?max-results=20${frenchOnly ? '&lr=fr' : ''}&q=${encodeURIComponent(query)}`;

export function parseGoogleSearch(xml: string, frenchOnly: boolean): Candidate[] {
  const entries: any[] = parser.parse(xml)?.feed?.entry ?? [];
  return entries.flatMap((entry): Candidate[] => {
    const title = text(entry.title?.[0]);
    const isbn = (entry.identifier ?? []).map((id: unknown) => parseIsbn(String(id).replace(/^ISBN:/, ''))).find((id: string | null) => id !== null);
    // Google renvoie aussi d'autres langues malgré la demande.
    if (!title || !isbn || (frenchOnly && entry.language !== 'fr')) return [];
    const authors = [...new Set<string>((entry.creator ?? []).map(text).filter(Boolean))];
    return [{
      ...splitTitle(title), authors, publisher: text(entry.publisher?.[0]), year: toYear(String(entry.date ?? '')), coverUrls: [],
      isbn: toIsbn13(isbn), searchable: [...entry.title.map(text), ...authors].join(' '),
    }];
  });
}

const NAMED: Record<string, string> = { '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };
/** Google code les caractères spéciaux deux fois. */
const text = (value: unknown) =>
  typeof value === 'string' ? clean(value.replace(/&(quot|apos|lt|gt|amp);/g, (entity) => NAMED[entity]!)) || null : null;
