import type { CatalogRepository, KnownNames } from '@/database/repositories/catalogRepository';
import type { ImageRepository } from '@/database/repositories/imageRepository';
import { indexEdition } from '@/database/search/searchIndexer';
import type { TransactionRunner, Tx } from '@/database/transaction';
import type { LookupResult } from '@/services/lookup/types';
import type { ImageStorage } from '@/services/images/imageStorage';
import type { BookInput, CoverChange, ImageRef, StoredWork } from '@/types/catalog';

import { fillGaps, mergeEdit, type BookPart } from '../missing';

interface Dependencies {
  repository: CatalogRepository;
  imageRepository: ImageRepository;
  images: ImageStorage;
  transactions: TransactionRunner;
  onChange: () => void;
}

export type CatalogService = ReturnType<typeof createCatalogService>;

export function createCatalogService(deps: Dependencies) {
  const { repository, imageRepository, images, transactions } = deps;

  /** Exécute l'écriture, avec la nouvelle couverture dans la même transaction s'il y en a une. */
  async function write<T>(coverUri: string | null, task: (tx: Tx, coverId: string | null) => Promise<T>): Promise<T> {
    const result = coverUri
      ? await images.storeCover(coverUri, { attach: (tx, image) => task(tx, image.id) })
      : await transactions.run((tx) => task(tx, null));
    deps.onChange();
    return result;
  }

  return {
    get: repository.get,
    findByIsbn: repository.findByIsbn,
    suggest: repository.suggest,
    list: repository.list,
    count: repository.count,
    listSeries: repository.listSeries,
    seriesBooks: repository.seriesBooks,
    getSeries: async (id: string, collectionId: string) =>
      (await repository.listSeries(collectionId)).find((series) => series.id === id) ?? null,
    sections: repository.sections,
    listIncomplete: repository.listIncomplete,
    seriesOf: repository.seriesOf,
    seriesSyncedSince: repository.seriesSyncedSince,
    readAll: repository.readAll,

    create: (book: BookInput, coverUri: string | null): Promise<string> =>
      write(coverUri, async (tx, coverId) => {
        const id = await repository.insert(tx, book, coverId);
        await indexEdition(tx, id);
        return id;
      }),

    /** Ajoute toutes les œuvres ou aucune ; renvoie leurs identifiants. */
    addAll: (collectionId: string, works: StoredWork[]): Promise<string[]> =>
      write(null, async (tx) => {
        const names: KnownNames = new Map();
        const ids: string[] = [];
        for (const { rating, ...book } of works) {
          const id = await repository.insert(tx, { ...book, collectionId }, null, names);
          if (rating !== null) await repository.setRating(tx, id, rating);
          await indexEdition(tx, id);
          ids.push(id);
        }
        return ids;
      }),

    /** `opened` : la fiche telle qu'elle était à l'ouverture. Ce qui a changé depuis, sans être touché à la main, est gardé. */
    async update(id: string, edited: BookInput, cover: CoverChange, opened?: BookInput) {
      const discarded: ImageRef[] = [];
      await write(cover.kind === 'replace' ? cover.uri : null, async (tx, coverId) => {
        // Même connexion que la transaction : la lecture est à jour.
        const current = opened && (await repository.get(id));
        await repository.update(tx, id, opened && current ? mergeEdit(edited, opened, current) : edited);
        if (cover.kind !== 'keep') {
          const replaced = await imageRepository.coverOf(tx, id);
          await repository.setCover(tx, id, coverId);
          if (replaced) {
            await imageRepository.delete(tx, replaced.id);
            discarded.push(replaced);
          }
        }
        discarded.push(...(await repository.deleteUnusedNames(tx)));
        await indexEdition(tx, id);
      });
      discarded.forEach(images.discardFiles);
    },

    /** Complète les champs vides d'une fiche, sans rien remplacer ; null si elle n'existe plus. */
    async fillMissing(id: string, found: LookupResult['book']): Promise<BookPart[] | null> {
      const discarded: ImageRef[] = [];
      const filled = await transactions.run(async (tx) => {
        const current = await repository.get(id);
        if (!current) return null;
        const result = fillGaps(current, found, await repository.seriesNames());
        if (result.filled.length) {
          await repository.update(tx, id, result.book);
          discarded.push(...(await repository.deleteUnusedNames(tx)));
          await indexEdition(tx, id);
        }
        return result.filled;
      });
      discarded.forEach(images.discardFiles);
      if (filled?.length) deps.onChange();
      return filled;
    },

    /** Ajoute une couverture trouvée en ligne, sans jamais remplacer celle choisie entre-temps. */
    addCover: (id: string, coverUri: string) =>
      write(coverUri, async (tx, coverId) => {
        if (!(await repository.isWithoutCover(tx, id))) throw new Error('Cette œuvre a été modifiée ou supprimée pendant la recherche.');
        await repository.setCover(tx, id, coverId);
      }),

    async delete(id: string) {
      const discarded: ImageRef[] = [];
      await write(null, async (tx) => {
        if (await repository.hasPersonalData(tx, id)) {
          throw new Error('Des prêts, lectures ou souhaits sont liés à cette œuvre.');
        }
        const cover = await imageRepository.coverOf(tx, id);
        await repository.delete(tx, id);
        if (cover) {
          await imageRepository.delete(tx, cover.id);
          discarded.push(cover);
        }
        discarded.push(...(await repository.deleteUnusedNames(tx)));
      });
      discarded.forEach(images.discardFiles);
    },

    /** Vignette choisie à la main : remplace la précédente. */
    async replaceSeriesPicture(id: string, uri: string) {
      let replaced: ImageRef | null = null;
      await write(uri, async (tx, imageId) => {
        replaced = await repository.seriesPicture(tx, id);
        await repository.setSeriesPicture(tx, id, imageId!);
        if (replaced) await imageRepository.delete(tx, replaced.id);
      });
      if (replaced) images.discardFiles(replaced);
    },

    /** Vignette trouvée en ligne : ne remplace jamais celle choisie entre-temps. */
    addSeriesPicture: (id: string, uri: string) =>
      write(uri, async (tx, imageId) => {
        if (await repository.seriesPicture(tx, id)) throw new Error('La vignette a été changée pendant la recherche.');
        await repository.setSeriesPicture(tx, id, imageId!);
      }),

    setSeriesFacts: (id: string, facts: { total: number | null; wikipediaUrl: string | null }) =>
      write(null, (tx) => repository.setSeriesFacts(tx, id, facts)),
    setManualTotal: (id: string, total: number | null) => write(null, (tx) => repository.setManualTotal(tx, id, total)),
    setSynced: (kind: 'books' | 'series', id: string, complete: boolean) =>
      // Sans prévenir les écrans : ils reliraient tout à chaque œuvre, même quand rien n'a changé.
      transactions.run((tx) => repository.setSynced(tx, kind, id, complete)),
    setRating: (id: string, rating: number | null) => write(null, (tx) => repository.setRating(tx, id, rating)),
  };
}
