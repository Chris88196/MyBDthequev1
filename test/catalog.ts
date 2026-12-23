import { randomUUID } from 'node:crypto';

import { initializeDatabase } from '@/database/client';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createTransactionRunner } from '@/database/transaction';
import { createCatalogService } from '@/features/catalog/services/catalogService';
import { createImageStorage } from '@/services/images/imageStorage';
import type { CopyInput, EditionInput, WorkInput } from '@/types/catalog';

import { openNodeDriver } from './nodeDriver';

export const work = (extra: Partial<WorkInput> = {}): WorkInput => ({
  title: 'Âme rouge', originalTitle: null, workType: 'BD', description: null, genre: null, language: null,
  authors: [{ name: 'Juan Díaz Canales', role: 'WRITER' }, { name: 'Juanjo Guarnido', role: 'ARTIST' }], ...extra,
});
export const edition = (extra: Partial<EditionInput> = {}): EditionInput => ({
  title: null, isbn: null, publisher: 'Dargaud', publicationDate: '2005-11', editionType: 'ORIGINAL',
  pageCount: null, format: null, language: null, ...extra,
});
export const copy = (extra: Partial<CopyInput> = {}): CopyInput => ({
  acquisitionDate: null, purchasePriceCents: null, condition: null, location: null, comment: null, ...extra,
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
    db, repository: createCatalogRepository(db, randomUUID, now), imageRepository, images, transactions, onChange,
  });
  const count = async (table: string) => (await db.all<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n;
  const search = async (match: string) =>
    (await db.all<{ id: string }>(
      `SELECT d.edition_id AS id FROM search_fts JOIN search_documents d ON d.doc_id = search_fts.rowid
       WHERE search_fts MATCH ?`, [match])).map((row) => row.id);
  return { db, catalog, files, count, search, onChange };
}
