import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

import type { ByteSink } from './io';

/** Écrit l'archive au fil de l'eau : seule l'entrée en cours est en mémoire. */
export function createZipWriter(sink: ByteSink) {
  let failure: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else sink(chunk);
  });
  const check = () => {
    if (failure) throw failure;
  };
  return {
    /** `compress` est inutile pour les JPEG, déjà compressés. */
    add(name: string, bytes: Uint8Array, compress: boolean) {
      const entry = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
      zip.add(entry);
      entry.push(bytes, true);
      check();
    },
    finish() {
      zip.end();
      check();
    },
  };
}
