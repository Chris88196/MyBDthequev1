import { Directory, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

const ACTIVE_LIBRARY_KEY = 'activeLibraryId';

/** Dossier de la bibliothèque active. Une restauration n'aura qu'à changer ce pointeur. */
export function locateActiveLibrary(newId: () => string) {
  let id = Storage.getItemSync(ACTIVE_LIBRARY_KEY);
  if (!id) {
    id = newId();
    Storage.setItemSync(ACTIVE_LIBRARY_KEY, id);
  }
  const root = new Directory(Paths.document, 'libraries', id);
  root.create({ intermediates: true, idempotent: true });
  return { id, root };
}

/** SQLite attend un chemin système, expo-file-system fournit une URI. */
export function toNativePath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/\/$/, '');
}
