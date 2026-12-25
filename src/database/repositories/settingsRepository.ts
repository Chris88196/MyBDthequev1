import { first, type SqlDriver } from '../driver';
import type { SavedReco } from '@/types/reco';
import type { UpdateJob } from '@/types/update';

import type { Tx } from '../transaction';

export interface AppSettings {
  libraryId: string;
  theme: 'system' | 'light' | 'dark';
  collectionLayout: 'grid' | 'list';
  gridColumns: 2 | 3 | 4 | 5;
  /** Collection ouverte la dernière fois. */
  lastCollectionId: string;
  /** Une seule vignette par série dans l'onglet Œuvres. */
  collapseSeries: boolean;
  /** Barres de recherche et de tri de l'onglet Œuvres. */
  barHeight: 'narrow' | 'wide';
  /** Lignes du résumé affichées avant l'appui ; 0 : toutes. */
  summaryLines: 5 | 10 | 20 | 0;
  /** Recherche par titre ou auteur. */
  searchLimit: 5 | 10 | 20 | 30;
  searchEditions: 'all' | 'latest';
  searchLanguage: 'french' | 'all';
  /** Mises à jour lancées toutes seules après un import. */
  updateBooksAfterImport: boolean;
  updateSeriesAfterImport: boolean;
  /** Rythme des demandes aux sources pendant une mise à jour. */
  syncRhythm: 'gentle' | 'normal' | 'fast';
  /** Jours pendant lesquels une œuvre ou une série déjà synchronisée n'est pas refaite ; 0 : toujours refaite. */
  syncDays: number;
  /** Adresse donnée aux sources qui demandent un contact ; vide : aucune. */
  contactEmail: string;
  /** Mises à jour à reprendre si l'application a été fermée, et avancement de la première. */
  updateQueue: UpdateJob[];
  updateCursor: { job: string; index: number };
  /** Dernière demande et dernières propositions, par identifiant de collection. */
  [reco: `reco:${string}`]: SavedReco;
}

export const DEFAULT_GRID_COLUMNS: AppSettings['gridColumns'] = 3;
export const DEFAULT_BAR_HEIGHT: AppSettings['barHeight'] = 'narrow';
export const DEFAULT_SUMMARY_LINES: AppSettings['summaryLines'] = 10;
export const DEFAULT_RHYTHM: AppSettings['syncRhythm'] = 'normal';
export const DEFAULT_SYNC_DAYS = 30;
export const DEFAULT_SEARCH: Pick<AppSettings, 'searchLimit' | 'searchEditions' | 'searchLanguage'> = {
  searchLimit: 10, searchEditions: 'all', searchLanguage: 'french',
};

export interface SettingsRepository {
  get<K extends keyof AppSettings>(key: K): Promise<AppSettings[K] | null>;
  set<K extends keyof AppSettings>(tx: Tx, key: K, value: AppSettings[K]): Promise<void>;
}

export function createSettingsRepository(db: SqlDriver, now: () => string): SettingsRepository {
  return {
    async get(key) {
      const row = await first<{ value: string }>(db, 'SELECT value FROM app_settings WHERE key = ?', [key]);
      return row ? JSON.parse(row.value) : null;
    },
    async set(tx, key, value) {
      await tx.run(
        `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, JSON.stringify(value), now()],
      );
    },
  };
}
