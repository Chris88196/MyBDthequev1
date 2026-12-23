import type { CatalogRepository } from '@/database/repositories/catalogRepository';
import type { ImageRepository } from '@/database/repositories/imageRepository';
import { indexEdition, indexWork } from '@/database/search/searchIndexer';
import type { SqlDriver } from '@/database/driver';
import type { TransactionRunner, Tx } from '@/database/transaction';
import type { ImageStorage } from '@/services/images/imageStorage';
import type { CopyInput, CoverChange, EditionInput, ImageRef, WorkInput } from '@/types/catalog';

interface Dependencies {
  db: SqlDriver;
  repository: CatalogRepository;
  imageRepository: ImageRepository;
  images: ImageStorage;
  transactions: TransactionRunner;
  onChange: () => void;
}

export interface NewEdition {
  work: { id: string } | { input: WorkInput };
  edition: EditionInput;
  /** null : référence connue mais non possédée. */
  copy: CopyInput | null;
  coverUri: string | null;
}

export class DeletionBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DeletionBlockedError';
  }
}

export type CatalogService = ReturnType<typeof createCatalogService>;

export function createCatalogService(deps: Dependencies) {
  const { db, repository, imageRepository, images, transactions } = deps;

  /** Exécute l'écriture, avec la nouvelle couverture dans la même transaction s'il y en a une. */
  async function write<T>(coverUri: string | null, task: (tx: Tx, coverId: string | null) => Promise<T>): Promise<T> {
    const result = coverUri
      ? await images.storeCover(coverUri, { attach: (tx, image) => task(tx, image.id) })
      : await transactions.run((tx) => task(tx, null));
    deps.onChange();
    return result;
  }

  return {
    getEdition: repository.getEdition,
    getWork: repository.getWork,
    getCopy: repository.getCopy,
    findByIsbn: repository.findByIsbn,
    suggest: repository.suggest,
    listCollection: repository.listCollection,
    countCollection: repository.countCollection,
    deletionImpact: (editionId: string) => repository.deletionImpact(db, editionId),

    create: ({ work, edition, copy, coverUri }: NewEdition): Promise<string> =>
      write(coverUri, async (tx, coverId) => {
        const workId = 'id' in work ? work.id : await repository.insertWork(tx, work.input);
        const editionId = await repository.insertEdition(tx, workId, edition, coverId);
        if (copy) await repository.insertCopy(tx, editionId, copy);
        await indexEdition(tx, editionId);
        return editionId;
      }),

    updateWork: (id: string, input: WorkInput) =>
      write(null, async (tx) => {
        await repository.updateWork(tx, id, input);
        await repository.deleteUnusedNames(tx);
        await indexWork(tx, id);
      }),

    async updateEdition(id: string, input: EditionInput, cover: CoverChange) {
      let replaced: ImageRef | null = null;
      await write(cover.kind === 'replace' ? cover.uri : null, async (tx, coverId) => {
        await repository.updateEdition(tx, id, input);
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

    async deleteEdition(id: string) {
      let cover: ImageRef | null = null;
      await write(null, async (tx) => {
        // Relu dans la transaction : la situation a pu changer depuis la confirmation.
        const { blockers, deletesWork } = await repository.deletionImpact(tx, id);
        if (blockers.loans || blockers.readings || blockers.wishes) {
          throw new DeletionBlockedError('Des prêts, lectures ou souhaits sont liés à cette édition.');
        }
        cover = await imageRepository.coverOf(tx, id);
        const workId = await repository.deleteEdition(tx, id);
        if (deletesWork) await repository.deleteWork(tx, workId);
        if (cover) await imageRepository.delete(tx, cover.id);
        await repository.deleteUnusedNames(tx);
      });
      if (cover) images.discardFiles(cover);
    },

    addCopy: (editionId: string, input: CopyInput) =>
      write(null, (tx) => repository.insertCopy(tx, editionId, input)),
    updateCopy: (id: string, input: CopyInput) => write(null, (tx) => repository.updateCopy(tx, id, input)),
    async deleteCopy(id: string) {
      if ((await repository.countCopyHistory(id)) > 0) {
        throw new DeletionBlockedError('Cet exemplaire a un historique de prêts.');
      }
      await write(null, (tx) => repository.deleteCopy(tx, id));
    },
  };
}
