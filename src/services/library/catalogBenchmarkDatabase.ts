import { Directory, Paths } from 'expo-file-system';

import { openExpoDriver } from '@/database/expoDriver';
import { runCatalogBenchmark } from '@/features/catalog/services/catalogBenchmark';

import { toNativePath } from './libraryLocator';

/** Mesure dans une base temporaire du cache, effacée ensuite : la vraie bibliothèque n'est jamais ouverte ici. */
export async function measureLargeCatalog(books: number, onProgress: (text: string) => void) {
  const directory = new Directory(Paths.cache, 'essai-catalogue');
  if (directory.exists) directory.delete();
  directory.create({ intermediates: true });
  try {
    const db = await openExpoDriver('essai.db', toNativePath(directory.uri));
    try {
      return await runCatalogBenchmark(db, books, onProgress);
    } finally {
      await db.close();
    }
  } finally {
    directory.delete();
  }
}
