import { inflateSync, strFromU8 } from 'fflate';

import { crc32 } from './crc32';
import type { RandomAccessReader } from './io';

export class InvalidArchiveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidArchiveError';
  }
}

export interface ZipEntry {
  name: string;
  size: number;
  compressedSize: number;
  method: number;
  crc: number;
  offset: number;
}

const EOCD_SIZE = 22;
const MAX_COMMENT = 0xffff;
const CENTRAL_HEADER_SIZE = 46;
const LOCAL_HEADER_SIZE = 30;

const viewOf = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Lit la table centrale. Formats ZIP64 et chiffrés refusés. */
export function readZipDirectory(reader: RandomAccessReader): ZipEntry[] {
  const tailSize = Math.min(reader.size, EOCD_SIZE + MAX_COMMENT);
  const tail = reader.read(reader.size - tailSize, tailSize);
  const tailView = viewOf(tail);
  let end = tail.length - EOCD_SIZE;
  while (end >= 0 && tailView.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new InvalidArchiveError('Archive ZIP incomplète ou invalide.');

  const count = tailView.getUint16(end + 10, true);
  const size = tailView.getUint32(end + 12, true);
  const start = tailView.getUint32(end + 16, true);
  if (count === 0xffff || start === 0xffffffff) {
    throw new InvalidArchiveError('Archive ZIP64 non prise en charge.');
  }
  if (start + size > reader.size) throw new InvalidArchiveError('Table des fichiers hors limites.');

  const directory = reader.read(start, size);
  const view = viewOf(directory);
  const entries: ZipEntry[] = [];
  const names = new Set<string>();
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + CENTRAL_HEADER_SIZE > directory.length || view.getUint32(at, true) !== 0x02014b50) {
      throw new InvalidArchiveError('Table des fichiers corrompue.');
    }
    const flags = view.getUint16(at + 8, true);
    if (flags & 1) throw new InvalidArchiveError('Archive chiffrée non prise en charge.');
    const nameLength = view.getUint16(at + 28, true);
    const nameStart = at + CENTRAL_HEADER_SIZE;
    const name = strFromU8(directory.subarray(nameStart, nameStart + nameLength), !(flags & 0x800));
    if (names.has(name)) throw new InvalidArchiveError(`Fichier en double : ${name}`);
    names.add(name);
    entries.push({
      name,
      method: view.getUint16(at + 10, true),
      crc: view.getUint32(at + 16, true),
      compressedSize: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      offset: view.getUint32(at + 42, true),
    });
    at = nameStart + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

export function readZipEntry(reader: RandomAccessReader, entry: ZipEntry, maxSize: number): Uint8Array {
  if (entry.size > maxSize) throw new InvalidArchiveError(`Fichier trop volumineux : ${entry.name}`);
  const header = reader.read(entry.offset, LOCAL_HEADER_SIZE);
  if (header.length < LOCAL_HEADER_SIZE || viewOf(header).getUint32(0, true) !== 0x04034b50) {
    throw new InvalidArchiveError(`En-tête corrompu : ${entry.name}`);
  }
  const start =
    entry.offset + LOCAL_HEADER_SIZE + viewOf(header).getUint16(26, true) + viewOf(header).getUint16(28, true);
  if (start + entry.compressedSize > reader.size) {
    throw new InvalidArchiveError(`Fichier tronqué : ${entry.name}`);
  }
  const raw = reader.read(start, entry.compressedSize);
  const bytes = decode(entry, raw);
  if (bytes.length !== entry.size || crc32(bytes) !== entry.crc) {
    throw new InvalidArchiveError(`Contenu corrompu : ${entry.name}`);
  }
  return bytes;
}

function decode(entry: ZipEntry, raw: Uint8Array): Uint8Array {
  if (entry.method === 0) return raw;
  if (entry.method !== 8) throw new InvalidArchiveError(`Compression inconnue : ${entry.name}`);
  try {
    // Tampon borné à la taille annoncée : une archive piégée ne peut pas saturer la mémoire.
    return inflateSync(raw, { out: new Uint8Array(entry.size) });
  } catch {
    throw new InvalidArchiveError(`Contenu corrompu : ${entry.name}`);
  }
}
