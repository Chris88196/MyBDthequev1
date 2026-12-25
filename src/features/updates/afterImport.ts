import type { AppSettings } from '@/database/repositories/settingsRepository';

import type { UpdateRequest } from './updater';

/** Mises à jour à lancer après un import, selon les réglages : les œuvres ajoutées, puis leurs séries. */
export async function updatesAfterImport(
  books: string[], getSetting: <K extends keyof AppSettings>(key: K) => Promise<AppSettings[K] | null>,
): Promise<UpdateRequest[]> {
  const [withBooks, withSeries] = await Promise.all([getSetting('updateBooksAfterImport'), getSetting('updateSeriesAfterImport')]);
  if (!books.length) return [];
  return [
    ...(withBooks ?? true ? [{ kind: 'books' as const, ids: books }] : []),
    ...(withSeries ?? true ? [{ kind: 'series' as const, ofBooks: books }] : []),
  ];
}
