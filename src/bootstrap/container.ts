import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';

import { initializeDatabase } from '@/database/client';
import { openExpoDriver } from '@/database/expoDriver';
import { checkIntegrity, getSchemaVersion } from '@/database/migrator';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { createCollectionRepository } from '@/database/repositories/collectionRepository';
import { createImageRepository } from '@/database/repositories/imageRepository';
import { createSettingsRepository, DEFAULT_RHYTHM, DEFAULT_SYNC_DAYS, type AppSettings } from '@/database/repositories/settingsRepository';
import { fillAuthorKeys } from '@/database/search/authorKey';
import { createTransactionRunner } from '@/database/transaction';
import { createCatalogService } from '@/features/catalog/services/catalogService';
import { createCollectionService } from '@/features/collections/collectionService';
import { createUpdater } from '@/features/updates/updater';
import { createActivity } from '@/services/activity';
import { clearTemporaryPhotos } from '@/services/images/camera';
import { createLibraryFiles, createThumbnailCache, expoImageProcessor } from '@/services/images/expoImages';
import { createImageStorage } from '@/services/images/imageStorage';
import { createBookLookup } from '@/services/lookup/bookLookup';
import { createSeriesLookup } from '@/services/lookup/seriesLookup';
import { downloadToCache, fetchText, getText, hasContact, setContact } from '@/services/lookup/network';
import { createPatientAccess } from '@/services/lookup/patient';
import { RHYTHMS } from '@/services/lookup/rhythm';
import { createTextSearch } from '@/services/lookup/textSearch';
import { locateActiveLibrary, toNativePath } from '@/services/library/libraryLocator';
import { createChangeSignal } from '@/utils/changeSignal';
import { throttle } from '@/utils/throttle';

/** Pendant une mise à jour, les écrans ne relisent la base que de temps en temps. */
const QUIET_MS = 3000;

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
  await fillAuthorKeys(driver);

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
  const catalogParts = { repository: createCatalogRepository(driver, randomUUID, now), imageRepository, images, transactions };
  const catalog = createCatalogService({ ...catalogParts, onChange: changes.emit });

  const collections = createCollectionService({
    repository: createCollectionRepository(driver, randomUUID, now),
    transactions,
    onChange: changes.emit,
  });

  const settings = {
    get: settingsRepository.get,
    set: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) =>
      transactions.run((tx) => settingsRepository.set(tx, key, value)),
  };
  setContact((await settings.get('contactEmail')) || null);

  /** Ce qui a été synchronisé depuis cette date n'est pas refait ; null : tout est refait. */
  const syncedSince = async () => {
    const days = (await settings.get('syncDays')) ?? DEFAULT_SYNC_DAYS;
    return days ? new Date(Date.now() - days * 86_400_000).toISOString() : null;
  };

  const updates = createUpdater({
    syncedSince,
    catalog: createCatalogService({ ...catalogParts, onChange: throttle(changes.emit, QUIET_MS) }),
    async openSources(signal) {
      const { parallel, factor } = RHYTHMS[(await settings.get('syncRhythm')) ?? DEFAULT_RHYTHM];
      const access = createPatientAccess({ fetchText, download: downloadToCache, identified: hasContact(), factor, signal });
      return { parallel, findMissing: createBookLookup(access).findMissing, findSeries: createSeriesLookup(access) };
    },
    storage: {
      loadQueue: () => settings.get('updateQueue'),
      saveQueue: (queue) => settings.set('updateQueue', queue),
      loadCursor: () => settings.get('updateCursor'),
      saveCursor: (cursor) => settings.set('updateCursor', cursor),
    },
    activity: createActivity(),
    newId: randomUUID,
  });

  return {
    changes,
    catalog,
    collections,
    lookup: createBookLookup({ getText, download: downloadToCache }),
    textSearch: createTextSearch({ getText }),
    updates,
    syncedSince,
    images,
    recentImages: (limit: number) => imageRepository.listRecent(limit),
    settings,
    /** Enregistre l'adresse de contact et l'utilise aussitôt ; vide pour n'en donner aucune. */
    async saveContact(email: string) {
      await settings.set('contactEmail', email);
      setContact(email || null);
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
