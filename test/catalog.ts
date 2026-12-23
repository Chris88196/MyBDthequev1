import { randomUUID } from 'node:crypto';

import { initializeDatabase } from '@/database/client';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createTransactionRunner } from '@/database/transaction';
import { createCatalogService } from '@/features/catalog/services/catalogService';
import { createImageStorage } from '@/services/images/imageStorage';
import type { BookInput } from '@/types/catalog';

import { openNodeDriver } from './nodeDriver';

export const book = (extra: Partial<BookInput> = {}): BookInput => ({
  title: 'Âme rouge', series: null, volume: null, authors: ['Juan Díaz Canales', 'Juanjo Guarnido'], publisher: 'Dargaud', year: 2005,
  isbn: null, summary: null, ...extra,
});

/** Service réel sur vrai SQLite ; seuls les fichiers sont simulés. */
export async function setupCatalog() {
  const db = openNodeDriver();
  await initializeDatabase(db);
  let clock = 0;
  const now = () => new Date(1767225600000 + clock++ * 1000).toISOString();
  const files = new Set<string>();
  const transactions = createTransactionRunner(db);
  const imageRepository = createImageRepository(db);
  const images = createImageStorage({
    repository: imageRepository, transactions, newId: randomUUID, now,
    processor: { toJpeg: async () => ({ uri: 'tmp', width: 10, height: 10 }) },
    files: {
      importFile: async (_uri, path) => (files.add(path), 1),
      delete: (path) => void files.delete(path),
      listCovers: () => [...files],
      uri: (path) => path,
    },
    thumbnails: { find: () => null, save: async (id) => id, delete: () => undefined },
  });
  const onChange = jest.fn();
  const catalog = createCatalogService({
    repository: createCatalogRepository(db, randomUUID, now), imageRepository, images, transactions, onChange,
  });
  const count = async (table: string) => (await db.all<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n;
  const search = async (text: string) =>
    (await catalog.list({ search: text, sort: 'TITLE' }, 0, 50)).map((item) => item.title);
  return { db, catalog, files, count, search, onChange };
}
