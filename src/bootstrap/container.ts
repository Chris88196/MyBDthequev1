import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';

import { initializeDatabase } from '@/database/client';
import { openExpoDriver } from '@/database/expoDriver';
import { checkIntegrity, getSchemaVersion } from '@/database/migrator';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { createCollectionRepository } from '@/database/repositories/collectionRepository';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createSettingsRepository, type AppSettings } from '@/database/repositories/settingsRepository';
import { createTransactionRunner } from '@/database/transaction';
import { createCatalogService } from '@/features/catalog/services/catalogService';
import { createCollectionService } from '@/features/collections/collectionService';
import { clearTemporaryPhotos } from '@/services/images/camera';
import { createLibraryFiles, createThumbnailCache, expoImageProcessor } from '@/services/images/expoImages';
import { createImageStorage } from '@/services/images/imageStorage';
import { createBookLookup } from '@/services/lookup/bookLookup';
import { createSeriesLookup } from '@/services/lookup/seriesLookup';
import { downloadToCache, getText } from '@/services/lookup/network';
import { createTextSearch } from '@/services/lookup/textSearch';
import { locateActiveLibrary, toNativePath } from '@/services/library/libraryLocator';
import { createChangeSignal } from '@/utils/changeSignal';

const now = () => new Date().toISOString();

export async function createContainer() {
  clearTemporaryPhotos();
  const library = locateActiveLibrary(randomUUID);
  const driver = await openExpoDriver('library.db', toNativePath(library.root.uri));
  await initializeDatabase(driver, {
    async backup(fromVersion) {
      const copy = new File(library.root, `avant-migration-v${fromVersion}.db`);
      if (copy.exists) copy.delete();
      await driver.run('VACUUM INTO ?', [toNativePath(copy.uri)]);
    },
  });

  const transactions = createTransactionRunner(driver);
  const settingsRepository = createSettingsRepository(driver, now);
  if (!(await settingsRepository.get('libraryId'))) {
    await transactions.run((tx) => settingsRepository.set(tx, 'libraryId', library.id));
  }
  const imageRepository = createImageRepository(driver);
  const images = createImageStorage({
    repository: imageRepository,
    transactions,
    processor: expoImageProcessor,
    files: createLibraryFiles(library.root),
    thumbnails: createThumbnailCache(),
    newId: randomUUID,
    now,
  });

  const changes = createChangeSignal();
  const catalog = createCatalogService({
    repository: createCatalogRepository(driver, randomUUID, now),
    imageRepository,
    images,
    transactions,
    onChange: changes.emit,
  });

  const collections = createCollectionService({
    repository: createCollectionRepository(driver, randomUUID, now),
    transactions,
    onChange: changes.emit,
  });

  return {
    changes,
    catalog,
    collections,
    lookup: createBookLookup({ getText, download: downloadToCache }),
    textSearch: createTextSearch({ getText }),
    seriesLookup: createSeriesLookup({ getText, download: downloadToCache }),
    images,
    recentImages: (limit: number) => imageRepository.listRecent(limit),
    settings: {
      get: settingsRepository.get,
      set: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
        transactions.run((tx) => settingsRepository.set(tx, key, value)),
    },
    diagnostics: {
      async database() {
        const [engine] = await driver.all<{ v: string }>('SELECT sqlite_version() AS v');
        const [keys] = await driver.all<{ foreign_keys: number }>('PRAGMA foreign_keys');
        return {
          schemaVersion: await getSchemaVersion(driver),
          sqliteVersion: engine?.v ?? '?',
          foreignKeys: keys?.foreign_keys === 1,
          problems: await checkIntegrity(driver),
        };
      },
    },
  };
}

export type Container = Awaited<ReturnType<typeof createContainer>>;
