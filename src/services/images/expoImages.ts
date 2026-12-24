import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { ImageProcessor, LibraryFiles, ThumbnailCache } from './ports';

export const expoImageProcessor: ImageProcessor = {
  async toJpeg(uri, maxSide, crop) {
    const context = ImageManipulator.manipulate(uri);
    if (crop) {
      context.crop({ originX: crop.x, originY: crop.y, width: crop.width, height: crop.height });
    }
    let image = await context.renderAsync();
    if (Math.max(image.width, image.height) > maxSide) {
      const size = image.width >= image.height ? { width: maxSide } : { height: maxSide };
      image = await context.resize(size).renderAsync();
    }
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return { uri: saved.uri, width: saved.width, height: saved.height };
  },
};

export function createLibraryFiles(root: Directory): LibraryFiles {
  const covers = new Directory(root, 'covers');
  covers.create({ intermediates: true, idempotent: true });
  return {
    async importFile(sourceUri, relativePath) {
      const target = new File(root, relativePath);
      await new File(sourceUri).move(target);
      return new File(root, relativePath).size ?? 0;
    },
    delete(relativePath) {
      const file = new File(root, relativePath);
      if (file.exists) file.delete();
    },
    listCovers: () =>
      covers
        .list()
        .filter((entry) => entry instanceof File)
        .map((file) => `covers/${file.name}`),
    uri: (relativePath) => new File(root, relativePath).uri,
  };
}

export function createThumbnailCache(): ThumbnailCache {
  const directory = new Directory(Paths.cache, 'thumbnails');
  const fileFor = (imageId: string) => new File(directory, `${imageId}.jpg`);
  return {
    find(imageId) {
      const file = fileFor(imageId);
      return file.exists ? file.uri : null;
    },
    delete(imageId) {
      const file = fileFor(imageId);
      if (file.exists) file.delete();
    },
    async save(imageId, sourceUri) {
      // Recréé à chaque fois : le système peut vider le cache à tout moment.
      directory.create({ intermediates: true, idempotent: true });
      await new File(sourceUri).move(fileFor(imageId), { overwrite: true });
      return fileFor(imageId).uri;
    },
  };
}
