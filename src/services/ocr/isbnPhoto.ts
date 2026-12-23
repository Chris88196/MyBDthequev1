import { File } from 'expo-file-system';

import { takePhoto } from '@/services/images/camera';
import { findIsbn } from '@/services/isbn/findIsbn';

import { localTextRecognition } from './textRecognition';

export type IsbnPhoto = { kind: 'cancelled' } | { kind: 'unreadable' } | { kind: 'found'; isbn: string };

/** Le code-barres d'un livre contient son ISBN. Il est plus sûr que le texte, mais les livres anciens n'en ont pas. */
async function fromBarcode(uri: string): Promise<string | null> {
  try {
    return findIsbn(await localTextRecognition.scanBarcodes(uri));
  } catch {
    return null; // il reste la lecture du texte
  }
}

/** Photographie un ISBN et le lit sur l'appareil. La photo est effacée dans tous les cas, même après un échec. */
export async function readIsbnFromCamera(onReading: () => void): Promise<IsbnPhoto> {
  const uri = await takePhoto();
  if (!uri) return { kind: 'cancelled' };
  try {
    onReading();
    const isbn = (await fromBarcode(uri)) ?? findIsbn((await localTextRecognition.recognize(uri)).map((block) => block.text));
    return isbn ? { kind: 'found', isbn } : { kind: 'unreadable' };
  } finally {
    const photo = new File(uri);
    if (photo.exists) photo.delete();
  }
}
