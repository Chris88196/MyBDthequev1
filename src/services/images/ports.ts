export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProcessedImage {
  uri: string;
  width: number;
  height: number;
}

export interface ImageProcessor {
  /** Recadre, réduit au plus grand côté indiqué (sans agrandir) et enregistre en JPEG. */
  toJpeg(uri: string, maxSide: number, crop?: CropRect): Promise<ProcessedImage>;
}

/** Fichiers de la bibliothèque active, désignés par chemin relatif. */
export interface LibraryFiles {
  /** Déplace un fichier temporaire dans la bibliothèque et renvoie sa taille. */
  importFile(sourceUri: string, relativePath: string): Promise<number>;
  delete(relativePath: string): void;
  listCovers(): string[];
  uri(relativePath: string): string;
}

export interface ThumbnailCache {
  find(imageId: string): string | null;
  save(imageId: string, sourceUri: string): Promise<string>;
  delete(imageId: string): void;
}
