import { File } from 'expo-file-system';

import { takePhoto } from '@/services/images/camera';

/** Prend une photo et la confie à `read`. Elle est effacée dans tous les cas, même après un échec ; null si l'on annule. */
export async function withPhoto<T>(onReading: () => void, read: (uri: string) => Promise<T>): Promise<T | null> {
  const uri = await takePhoto();
  if (!uri) return null;
  try {
    onReading();
    return await read(uri);
  } finally {
    const photo = new File(uri);
    if (photo.exists) photo.delete();
  }
}
