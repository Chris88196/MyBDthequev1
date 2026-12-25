import type { Book } from '@/types/catalog';

import type { UpdatePhase } from './updater';

export const KINDS: Record<UpdatePhase['kind'], string> = { books: 'œuvres', series: 'séries' };

export const progressOf = ({ done, total }: UpdatePhase) => (total === null ? 'préparation' : `${done} sur ${total}`);

export const PAUSE_NOTE =
  'La mise à jour continue quand vous changez d’écran dans Bulleo. Elle se met en pause si le téléphone est en veille ou si vous ouvrez une autre application, puis reprend à votre retour.';

/** JJ/MM/AAAA, à l'heure du téléphone. */
const day = (iso: string) => {
  const date = new Date(iso);
  return [date.getDate(), date.getMonth() + 1, date.getFullYear()].map((part) => String(part).padStart(2, '0')).join('/');
};

/** État de la dernière synchronisation d'une œuvre. */
export function syncLabel({ lastSyncedAt, syncFailed }: Pick<Book, 'lastSyncedAt' | 'syncFailed'>): string {
  if (syncFailed) return `Synchronisation KO : une source n’a pas répondu${lastSyncedAt ? ` (réussie le ${day(lastSyncedAt)})` : ''}`;
  return lastSyncedAt ? `Synchronisée le ${day(lastSyncedAt)}` : 'Jamais synchronisée';
}
