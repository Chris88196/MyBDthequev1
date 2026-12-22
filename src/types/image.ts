export interface StoredImage {
  id: string;
  fileName: string;
  /** Relatif au dossier de la bibliothèque : le chemin absolu change selon l'installation. */
  relativePath: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  width: number;
  height: number;
  fileSize: number;
  imageType: 'COVER' | 'OTHER';
  createdAt: string;
}
