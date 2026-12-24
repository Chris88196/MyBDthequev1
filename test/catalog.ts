import { randomUUID } from 'node:crypto';

import { initializeDatabase } from '@/database/client';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { createCollectionRepository } from '@/database/repositories/collectionRepository';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createTransactionRunner } from '@/database/transaction';
import { createCatalogService } from '@/features/catalog/services/catalogService';
import { createCollectionService } from '@/features/collections/collectionService';
import { createImageStorage } from '@/services/images/imageStorage';
import type { BookInput } from '@/types/catalog';

import { openNodeDriver } from './nodeDriver';

/** « Mes BD », créée avec la base. */
export const MES_BD = '00000000-0000-4000-8000-000000000101';

export const book = (extra: Partial<BookInput> = {}): BookInput => ({
  collectionId: MES_BD, title: 'Âme rouge', series: null, volume: null, authors: ['Juan Díaz Canales', 'Juanjo Guarnido'], publisher: 'Dargaud', year: 2005,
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
    (await catalog.list({ collectionId: MES_BD, search: text, sort: 'TITLE', reversed: false, collapsed: false }, 0, 50)).map((item) => item.title);
  const collections = createCollectionService({
    repository: createCollectionRepository(db, randomUUID, now), transactions, onChange,
  });
  return { db, catalog, collections, files, count, search, onChange };
}
