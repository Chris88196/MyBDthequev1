import { File } from 'expo-file-system';

import { takePhoto } from '@/services/images/camera';
import { findIsbn } from '@/services/isbn/findIsbn';

import { localTextRecognition } from './textRecognition';

export type IsbnPhoto = { kind: 'cancelled' } | { kind: 'unreadable' } | { kind: 'found'; isbn: string };

/** Photographie un ISBN et le lit sur l'appareil. La photo est effacée dans tous les cas, même après un échec. */
export async function readIsbnFromCamera(onReading: () => void): Promise<IsbnPhoto> {
  const uri = await takePhoto();
  if (!uri) return { kind: 'cancelled' };
  try {
    onReading();
    const blocks = await localTextRecognition.recognize(uri);
    const isbn = findIsbn(blocks.map((block) => block.text));
    return isbn ? { kind: 'found', isbn } : { kind: 'unreadable' };
  } finally {
    const photo = new File(uri);
    if (photo.exists) photo.delete();
  }
}
