import { readCoverLines, type CoverText } from './coverLines';
import { localTextRecognition } from './textRecognition';
import { withPhoto } from './withPhoto';

/** Photographie une couverture et lit son texte sur l'appareil ; null si l'on annule. */
export const readCoverFromCamera = (onReading: () => void): Promise<CoverText | null> =>
  withPhoto(onReading, async (uri) => readCoverLines(await localTextRecognition.recognize(uri)));
