import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { InvalidArchiveError, readZipDirectory, readZipEntry } from './zipReader';
import { createZipWriter } from './zipWriter';

const json = new TextEncoder().encode(JSON.stringify({ titre: 'Astérix', texte: 'é'.repeat(5000) }));
const image = new Uint8Array(20_000).map((_, i) => (i * 7919) & 0xff);

function build() {
  const chunks: Uint8Array[] = [];
  const writer = createZipWriter((chunk) => chunks.push(chunk.slice()));
  writer.add('database.json', json, true);
  writer.add('covers/é.jpg', image, false);
  writer.finish();
  return new Uint8Array(Buffer.concat(chunks));
}
const readerOf = (bytes: Uint8Array) => ({
  size: bytes.length,
  read: (offset: number, length: number) => bytes.slice(offset, offset + length),
});
const readAll = (bytes: Uint8Array, max = 1e6) => {
  const reader = readerOf(bytes);
  return readZipDirectory(reader).map((entry) => readZipEntry(reader, entry, max));
};

it('relit ce qui a été écrit', () => {
  const bytes = build();
  expect(readZipDirectory(readerOf(bytes)).map((e) => e.name)).toEqual(['database.json', 'covers/é.jpg']);
  expect(readAll(bytes)).toEqual([json, image]);
});

it("produit une archive valide pour l'outil unzip", () => {
  const directory = mkdtempSync(join(tmpdir(), 'zip-'));
  try {
    const path = join(directory, 'a.zip');
    writeFileSync(path, build());
    expect(execFileSync('unzip', ['-t', path], { encoding: 'utf8' })).toContain('No errors detected');
  } finally {
    rmSync(directory, { recursive: true });
  }
});

it('refuse les archives tronquées, altérées ou trop grosses', () => {
  const bytes = build();
  expect(() => readAll(bytes.slice(0, -30))).toThrow(InvalidArchiveError);
  expect(() => readAll(new Uint8Array(0))).toThrow(InvalidArchiveError);
  const altered = bytes.slice();
  altered[bytes.length - 5000]! ^= 0xff;
  expect(() => readAll(altered)).toThrow('Contenu corrompu');
  expect(() => readAll(bytes, 1000)).toThrow('trop volumineux');
});

it('refuse une taille annoncée mensongère', () => {
  const bytes = build();
  const view = new DataView(bytes.buffer);
  const central = view.getUint32(bytes.length - 6, true);
  view.setUint32(central + 24, 10, true);
  expect(() => readAll(bytes)).toThrow(InvalidArchiveError);
});
