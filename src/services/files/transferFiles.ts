import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { decodeText } from './decodeText';

/** Bien plus que des milliers d'œuvres ; au-delà, ce n'est pas un export de Bulleo. */
const MAX_SIZE = 20 * 1024 * 1024;

/** Écrit le fichier dans le cache, puis ouvre le menu de partage. Le fichier précédent est effacé. */
export async function shareTextFile(name: string, content: string, mimeType: string): Promise<void> {
  const directory = new Directory(Paths.cache, 'exports');
  if (directory.exists) directory.delete();
  directory.create({ intermediates: true });
  const file = new File(directory, name);
  file.create();
  file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/** Ouvre le choix de fichier d'Android ; null si l'on annule. Aucun filtre : le type annoncé d'un CSV varie d'une application à l'autre. */
export async function pickTextFile(): Promise<{ name: string; content: string } | null> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  const file = picked.result;
  if ((file.size ?? 0) > MAX_SIZE) throw new Error('Fichier trop gros pour un export de Bulleo.');
  return { name: file.name, content: decodeText(await file.bytes()) };
}
