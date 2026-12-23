import type { CatalogRepository } from '@/database/repositories/catalogRepository';
import type { ImageRepository } from '@/database/repositories/imageRepository';
import { indexEdition } from '@/database/search/searchIndexer';
import type { TransactionRunner, Tx } from '@/database/transaction';
import type { ImageStorage } from '@/services/images/imageStorage';
import type { BookInput, CoverChange, ImageRef } from '@/types/catalog';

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
    listWithoutCover: repository.listWithoutCover,

    create: (book: BookInput, coverUri: string | null): Promise<string> =>
      write(coverUri, async (tx, coverId) => {
        const id = await repository.insert(tx, book, coverId);
        await indexEdition(tx, id);
        return id;
      }),

    async update(id: string, book: BookInput, cover: CoverChange) {
      let replaced: ImageRef | null = null;
      await write(cover.kind === 'replace' ? cover.uri : null, async (tx, coverId) => {
        await repository.update(tx, id, book);
        if (cover.kind !== 'keep') {
          replaced = await imageRepository.coverOf(tx, id);
          await repository.setCover(tx, id, coverId);
          if (replaced) await imageRepository.delete(tx, replaced.id);
        }
        await repository.deleteUnusedNames(tx);
        await indexEdition(tx, id);
      });
      if (replaced) images.discardFiles(replaced);
    },

    /** Ajoute une couverture trouvée en ligne, sans jamais remplacer celle choisie entre-temps. */
    addCover: (id: string, coverUri: string) =>
      write(coverUri, async (tx, coverId) => {
        if (!(await repository.isWithoutCover(tx, id))) throw new Error('Ce livre a été modifié ou supprimé pendant la recherche.');
        await repository.setCover(tx, id, coverId);
      }),

    async delete(id: string) {
      let cover: ImageRef | null = null;
      await write(null, async (tx) => {
        if (await repository.hasPersonalData(tx, id)) {
          throw new Error('Des prêts, lectures ou souhaits sont liés à ce livre.');
        }
        cover = await imageRepository.coverOf(tx, id);
        await repository.delete(tx, id);
        if (cover) await imageRepository.delete(tx, cover.id);
        await repository.deleteUnusedNames(tx);
      });
      if (cover) images.discardFiles(cover);
    },
  };
}
