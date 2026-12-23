import { Directory, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

/** Ouvre l'appareil photo. Renvoie un fichier du cache de l'application, absent de la galerie ; null si l'on annule. */
export async function takePhoto(): Promise<string | null> {
  if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error("L'accès à l'appareil photo est refusé. Autorisez-le dans les réglages du téléphone.");
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] });
  return result.assets?.[0]?.uri ?? null;
}

/** Ouvre la galerie ; null si l'on annule. */
export const pickImage = async (): Promise<string | null> =>
  (await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] })).assets?.[0]?.uri ?? null;

/** Au démarrage : efface les photos restées dans le cache si Android a fermé l'application pendant la prise de vue. */
export function clearTemporaryPhotos(): void {
  try {
    const directory = new Directory(Paths.cache, 'ImagePicker');
    if (directory.exists) directory.delete();
  } catch {
    // Un cache impossible à vider ne doit pas empêcher l'ouverture.
  }
}
