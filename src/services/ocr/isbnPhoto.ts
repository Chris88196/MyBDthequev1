import { File } from 'expo-file-system';

import { takePhoto } from '@/services/images/camera';
import { findDoubtfulIsbn, findIsbn } from '@/services/isbn/findIsbn';

import { localTextRecognition } from './textRecognition';

export type IsbnPhoto = { kind: 'cancelled' } | { kind: 'unreadable'; doubtful: string | null } | { kind: 'found'; isbn: string };

/** Le code-barres d'un livre contient son ISBN. Il est plus sûr que le texte, mais les livres anciens n'en ont pas. */
async function fromBarcode(uri: string): Promise<string | null> {
  try {
    return findIsbn(await localTextRecognition.scanBarcodes(uri));
  } catch {
    return null; // il reste la lecture du texte
  }
}

async function fromText(uri: string): Promise<IsbnPhoto> {
  const blocks = (await localTextRecognition.recognize(uri)).map((block) => block.text);
  const isbn = findIsbn(blocks);
  return isbn ? { kind: 'found', isbn } : { kind: 'unreadable', doubtful: findDoubtfulIsbn(blocks) };
}

/** Photographie un ISBN et le lit sur l'appareil. La photo est effacée dans tous les cas, même après un échec. */
export async function readIsbnFromCamera(onReading: () => void): Promise<IsbnPhoto> {
  const uri = await takePhoto();
  if (!uri) return { kind: 'cancelled' };
  try {
    onReading();
    const isbn = await fromBarcode(uri);
    return isbn ? { kind: 'found', isbn } : await fromText(uri);
  } finally {
    const photo = new File(uri);
    if (photo.exists) photo.delete();
  }
}
