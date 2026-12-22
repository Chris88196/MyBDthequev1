/** Accès aléatoire en lecture : évite de charger l'archive en mémoire. */
export interface RandomAccessReader {
  readonly size: number;
  read(offset: number, length: number): Uint8Array;
}

export type ByteSink = (chunk: Uint8Array) => void;
