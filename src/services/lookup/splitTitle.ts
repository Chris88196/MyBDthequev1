import type { FoundBook } from './types';

/** « Blacksad - Tome 3 - Âme rouge » : série, tome, titre. « Blacksad, tome 1 » garde son titre entier. */
export function splitTitle(title: string): Pick<FoundBook, 'title' | 'series' | 'volume'> {
  const [, series, volume, rest] = /^(.+?)[\s,:(-]+(?:tome|vol\.?|volume)\s*(\d{1,4})(?!\d)[\s,:.)-]*(.*)$/i.exec(title) ?? [];
  return series ? { title: rest || title, series, volume: Number(volume) } : { title, series: null, volume: null };
}
