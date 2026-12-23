import { XMLParser } from 'fast-xml-parser';

import { toIsbn10 } from '@/services/isbn/isbn';

import { clean, toVolume, toYear } from './bnf';
import type { FoundBook } from './types';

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

const NAMED: Record<string, string> = { '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&amp;': '&' };
/** Google code les caractères spéciaux deux fois. */
const text = (value: unknown) =>
  typeof value === 'string' ? clean(value.replace(/&(quot|apos|lt|gt|amp);/g, (entity) => NAMED[entity]!)) || null : null;
