import { getRandomBytes } from 'expo-crypto';
import { File, FileMode, Paths } from 'expo-file-system';

import { readZipDirectory, readZipEntry } from './zipReader';
import { createZipWriter } from './zipWriter';

const IMAGE_BYTES = 150 * 1024;
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export interface ZipBenchmarkResult {
  files: number;
  megabytes: number;
  writeSeconds: number;
  readSeconds: number;
}

/** Prototype de phase 1 : mesure le ZIP en flux avec de fausses couvertures. */
export async function runZipBenchmark(
  targetMegabytes: number,
  onProgress: (label: string) => void,
): Promise<ZipBenchmarkResult> {
  const required = targetMegabytes * 1.2 * 1e6;
  if (Paths.availableDiskSpace < required) {
    throw new Error(`Espace libre insuffisant : ${Math.ceil(required / 1e6)} Mo nécessaires.`);
  }
  const files = Math.ceil((targetMegabytes * 1e6) / IMAGE_BYTES);
  // Appelé par blocs : le générateur natif limite la taille d'une demande.
  const image = new Uint8Array(IMAGE_BYTES);
  for (let i = 0; i < IMAGE_BYTES; i += 1024) image.set(getRandomBytes(1024), i);

  const archive = new File(Paths.cache, 'prototype.zip');
  archive.create({ overwrite: true });
  try {
    const writeStart = performance.now();
    const output = archive.open(FileMode.WriteOnly);
    try {
      const writer = createZipWriter((chunk) => output.writeBytesSync(chunk));
      for (let i = 0; i < files; i++) {
        image[0] = i & 0xff;
        writer.add(`covers/${i}.jpg`, image, false);
        if (i % 10 === 0) {
          onProgress(`Écriture ${Math.round((i / files) * 100)} %`);
          await pause();
        }
      }
      writer.finish();
    } finally {
      output.close();
    }
    const writeSeconds = (performance.now() - writeStart) / 1000;

    const readStart = performance.now();
    const input = archive.open(FileMode.ReadOnly);
    let megabytes = 0;
    try {
      const reader = {
        size: input.size ?? 0,
        read(offset: number, length: number) {
          input.offset = offset;
          return input.readBytesSync(length);
        },
      };
      megabytes = reader.size / 1e6;
      const entries = readZipDirectory(reader);
      if (entries.length !== files) throw new Error('Nombre de fichiers incorrect.');
      for (const [i, entry] of entries.entries()) {
        readZipEntry(reader, entry, IMAGE_BYTES);
        if (i % 10 === 0) {
          onProgress(`Vérification ${Math.round((i / files) * 100)} %`);
          await pause();
        }
      }
    } finally {
      input.close();
    }
    return { files, megabytes, writeSeconds, readSeconds: (performance.now() - readStart) / 1000 };
  } finally {
    if (archive.exists) archive.delete();
  }
}
