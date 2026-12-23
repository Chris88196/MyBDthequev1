import type { ImageRepository } from '@/database/repositories/imageRepository';
import type { TransactionRunner, Tx } from '@/database/transaction';
import type { ImageRef } from '@/types/catalog';
import type { StoredImage } from '@/types/image';

import type { CropRect, ImageProcessor, LibraryFiles, ThumbnailCache } from './ports';

const COVER_MAX_SIDE = 1200;
const THUMBNAIL_MAX_SIDE = 300;

export interface ImageStorage {
  /** `attach` rattache l'image dans la même transaction : tout est enregistré, ou rien. */
  storeCover<T>(sourceUri: string, options: { crop?: CropRect; attach: (tx: Tx, image: StoredImage) => Promise<T> }): Promise<T>;
  uri(image: ImageRef): string;
  thumbnailUri(image: ImageRef): Promise<string>;
  /** À appeler après la suppression validée de la ligne ; un échec est rattrapé au démarrage suivant. */
  discardFiles(image: ImageRef): void;
  /** Supprime les fichiers sans ligne en base ; renvoie leur nombre. */
  removeOrphanFiles(): Promise<number>;
}

interface Dependencies {
  repository: ImageRepository;
  transactions: TransactionRunner;
  processor: ImageProcessor;
  files: LibraryFiles;
  thumbnails: ThumbnailCache;
  newId: () => string;
  now: () => string;
}

export function createImageStorage(deps: Dependencies): ImageStorage {
  const { repository, transactions, processor, files, thumbnails } = deps;
  // Une même vignette demandée par plusieurs cellules n'est calculée qu'une fois.
  const pending = new Map<string, Promise<string>>();
  return {
    async storeCover(sourceUri, { crop, attach }) {
      const jpeg = await processor.toJpeg(sourceUri, COVER_MAX_SIDE, crop);
      const id = deps.newId();
      const fileName = `${id}.jpg`;
      const relativePath = `covers/${fileName}`;
      try {
        // Fichier déplacé dans la transaction : le nettoyage, lui aussi en file, ne peut pas
        // le prendre pour un orphelin avant l'insertion de sa ligne.
        return await transactions.run(async (tx) => {
          const image: StoredImage = {
            id,
            fileName,
            relativePath,
            mimeType: 'image/jpeg',
            width: jpeg.width,
            height: jpeg.height,
            fileSize: await files.importFile(jpeg.uri, relativePath),
            imageType: 'COVER',
            createdAt: deps.now(),
          };
          await repository.insert(tx, image);
          return attach(tx, image);
        });
      } catch (error) {
        files.delete(relativePath);
        throw error;
      }
    },
    uri: (image) => files.uri(image.relativePath),
    async thumbnailUri(image) {
      const cached = thumbnails.find(image.id);
      if (cached) return cached;
      const running = pending.get(image.id);
      if (running) return running;
      const task = processor
        .toJpeg(files.uri(image.relativePath), THUMBNAIL_MAX_SIDE)
        .then((small) => thumbnails.save(image.id, small.uri))
        .finally(() => pending.delete(image.id));
      pending.set(image.id, task);
      return task;
    },
    discardFiles(image) {
      try {
        files.delete(image.relativePath);
        thumbnails.delete(image.id);
      } catch {
        // Fichier sans ligne en base : removeOrphanFiles le supprimera.
      }
    },
    removeOrphanFiles: () =>
      transactions.run(async () => {
        const known = new Set(await repository.listPaths());
        const orphans = files.listCovers().filter((path) => !known.has(path));
        orphans.forEach((path) => files.delete(path));
        return orphans.length;
      }),
  };
}
