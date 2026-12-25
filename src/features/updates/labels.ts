import type { UpdatePhase } from './updater';

export const KINDS: Record<UpdatePhase['kind'], string> = { books: 'œuvres', series: 'séries' };

export const progressOf = ({ done, total }: UpdatePhase) => (total === null ? 'préparation' : `${done} sur ${total}`);

export const PAUSE_NOTE =
  'La mise à jour continue quand vous changez d’écran dans Bulleo. Elle se met en pause si le téléphone est en veille ou si vous ouvrez une autre application, puis reprend à votre retour.';
