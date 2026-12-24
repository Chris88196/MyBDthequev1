import { toVolume, toYear } from './bnf';
import type { FoundBook } from './types';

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

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().normalize('NFC') : null);
