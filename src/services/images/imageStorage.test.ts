import { randomUUID } from 'node:crypto';

import { initializeDatabase } from '@/database/client';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createTransactionRunner } from '@/database/transaction';

import { openNodeDriver } from '../../../test/nodeDriver';
import { createImageStorage } from './imageStorage';

async function setup() {
  const db = openNodeDriver();
  await initializeDatabase(db);
  const stored = new Set<string>();
  const cached = new Map<string, string>();
  const toJpeg = jest.fn(async () => ({ uri: 'tmp.jpg', width: 800, height: 1200 }));
  const repository = createImageRepository(db);
  const storage = createImageStorage({
    repository,
    transactions: createTransactionRunner(db),
    processor: { toJpeg },
    files: {
      importFile: async (_source, path) => (stored.add(path), 1234),
      delete: (path) => void stored.delete(path),
      listCovers: () => [...stored],
      uri: (path) => `file:///lib/${path}`,
    },
    thumbnails: {
      find: (id) => cached.get(id) ?? null,
      save: async (id) => (cached.set(id, `file:///cache/${id}.jpg`), cached.get(id)!),
    },
    newId: randomUUID,
    now: () => '2026-01-01T00:00:00.000Z',
  });
  return { storage, repository, stored, toJpeg };
}

it('enregistre le fichier et sa ligne, avec un chemin relatif', async () => {
  const { storage, repository, stored } = await setup();
  const image = await storage.storeCover('photo.jpg');
  expect(await repository.listRecent(10)).toEqual([image]);
  expect([...stored]).toEqual([`covers/${image.id}.jpg`]);
});

it("ne laisse pas de fichier si l'insertion échoue", async () => {
  const { storage, repository, stored } = await setup();
  jest.spyOn(repository, 'insert').mockRejectedValue(new Error('disque plein'));
  await expect(storage.storeCover('photo.jpg')).rejects.toThrow('disque plein');
  expect(stored.size).toBe(0);
});

it('ne supprime que les fichiers orphelins, même pendant un ajout', async () => {
  const { storage, stored } = await setup();
  stored.add('covers/orphelin.jpg');
  const [image, removed] = await Promise.all([storage.storeCover('photo.jpg'), storage.removeOrphanFiles()]);
  expect(removed).toBe(1);
  expect([...stored]).toEqual([image.relativePath]);
});

it('ne crée la vignette qu’une fois', async () => {
  const { storage, toJpeg } = await setup();
  const image = await storage.storeCover('photo.jpg');
  await storage.thumbnailUri(image);
  await storage.thumbnailUri(image);
  expect(toJpeg).toHaveBeenCalledTimes(2);
});
