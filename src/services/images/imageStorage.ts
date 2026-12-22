import type { ImageRepository } from '@/database/repositories/imageRepository';
import type { TransactionRunner } from '@/database/transaction';
import type { StoredImage } from '@/types/image';

import type { CropRect, ImageProcessor, LibraryFiles, ThumbnailCache } from './ports';

const COVER_MAX_SIDE = 1200;
const THUMBNAIL_MAX_SIDE = 300;

export interface ImageStorage {
  storeCover(sourceUri: string, crop?: CropRect): Promise<StoredImage>;
  uri(image: StoredImage): string;
  thumbnailUri(image: StoredImage): Promise<string>;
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
  return {
    async storeCover(sourceUri, crop) {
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
          return image;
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
      const small = await processor.toJpeg(files.uri(image.relativePath), THUMBNAIL_MAX_SIDE);
      return thumbnails.save(image.id, small.uri);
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
