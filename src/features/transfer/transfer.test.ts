import { decodeText } from '@/services/files/decodeText';
import type { StoredWork } from '@/types/catalog';

import { book, MES_BD, setupCatalog } from '../../../test/catalog';

import { exportFileName } from './fileName';
import { readWorks, writeWorks, type TransferFormat } from './format';
import { planImport } from './planImport';

const work = (extra: Partial<StoredWork> = {}): StoredWork => {
  const { collectionId: _, ...rest } = book();
  return { ...rest, rating: null, ...extra };
};
const tricky = [
  work({ series: 'Blacksad', volume: 3, isbn: '9782205059250', rating: 4, summary: 'Il dit : "non" ;\nputs\tpart, seul.\r\n\r\nFin' }),
  work({ title: '"Entre guillemets"', authors: [], publisher: null, year: null, rating: 0 }),
  work({ title: '[Crochets]; œuvre', series: 'Hors-série' }),
];

describe('formats', () => {
  it.each<TransferFormat>(['csv', 'txt', 'json'])('relit en %s exactement ce qui a été écrit', (format) => {
    expect(readWorks(writeWorks(format, 'Mes BD', tricky))).toEqual({ works: tricky, errors: [], damagedIsbns: 0 });
  });

  it('écrit un CSV pour Excel en français', () => {
    expect(writeWorks('csv', 'Mes BD', [work({ isbn: '9782205059250' })])).toBe(
      '\uFEFFTitre;Série;Tome;Auteurs;Éditeur;Année;ISBN;Note;Résumé\r\nÂme rouge;;;Juan Díaz Canales, Juanjo Guarnido;Dargaud;2005;9782205059250;;\r\n',
    );
  });

  it('accepte colonnes déplacées, virgules et lignes vides, et signale les lignes fausses', () => {
    const text = [
      'ISBN,Titre,Série,Tome,Auteurs,Éditeur,Année,Note,Résumé',
      '"9,78221E+12",Un,,,"A, B",,,5,', ',,,,,,,,', '123,Deux,,,,,,,', ',,,,,,,,Sans titre', ',Trois,,2,,,,9,', ',Quatre,,,,,,,',
    ].join('\n');
    const read = readWorks(text);
    expect(read.works.map(({ title, isbn, authors, rating }) => [title, isbn, authors, rating])).toEqual([['Un', null, ['A', 'B'], 5], ['Quatre', null, [], null]]);
    expect(read.damagedIsbns).toBe(1);
    expect(read.errors).toEqual([
      'Ligne 4 (Deux) : ISBN incorrect : vérifiez les chiffres.',
      'Ligne 5 : Le titre est obligatoire.',
      'Ligne 6 (Trois) : Indiquez la série de ce tome. Note attendue : un nombre de 0 à 5.',
    ]);
  });

  it.each([
    ['', /pas un export/], ['bonjour', /pas un export/], ['[1]', /pas un export/], ['{"application":"bulleo"', /incomplet/],
    ['{"application":"bulleo","version":2,"works":[]}', /autre version/],
    [writeWorks('csv', 'x', tricky).slice(0, 150), /guillemet/],
  ])('refuse un fichier étranger ou coupé : %j', (text, message) => expect(() => readWorks(text)).toThrow(message));

  it('signale une œuvre JSON mal formée sans perdre les autres', () => {
    const text = JSON.stringify({ application: 'bulleo', version: 1, works: [null, { title: 'Bon' }, { title: {}, year: 'x' }] });
    const { works, errors } = readWorks(text);
    expect(works.map(({ title }) => title)).toContain('Bon');
    expect(errors.map((error) => error.slice(0, 7))).toEqual(['Œuvre 1', 'Œuvre 3']);
  });

  it('lit l’UTF-8 et l’encodage de Windows', () => {
    expect(decodeText(new TextEncoder().encode('Âme œuvre €'))).toBe('Âme œuvre €');
    expect(decodeText(Uint8Array.from([0xc2, 0x6d, 0x65, 0x20, 0x9c, 0x80]))).toBe('Âme œ€');
  });

  it('nomme le fichier sans caractère interdit', () => {
    const day = new Date(2026, 0, 5);
    expect(exportFileName('BD : été/hiver', 'csv', day)).toBe('BD été hiver 2026-01-05.csv');
    expect(exportFileName('???', 'json', day)).toBe('Collection 2026-01-05.json');
  });
});

it('écarte les doublons par ISBN, ou par titre, série et tome si un ISBN manque', () => {
  const existing = [work({ isbn: '2205059254' }), work({ title: 'Sans ISBN', series: 'S', volume: 1 })];
  const kept = [work({ isbn: '9782756095042' }), work({ title: 'Sans ISBN', series: 'S', volume: 2 })];
  const same = [
    work({ title: 'Autre titre', isbn: '9782205059250' }), work({ title: 'ame rouge' }), work({ title: 'sans isbn', series: 's', volume: 1, isbn: '9782505004585' }),
    kept[1]!,
  ];
  expect(planImport([...kept, ...same], existing)).toEqual({ additions: kept, duplicates: 4 });
});

it('exporte une collection et l’importe dans une autre, sans doublon au second passage', async () => {
  const { catalog, collections, count, search, onChange } = await setupCatalog();
  await catalog.addAll(MES_BD, tricky);
  const other = await collections.create('Copie');
  onChange.mockClear();
  const { works } = readWorks(writeWorks('csv', 'Mes BD', await catalog.readAll(MES_BD)));
  await catalog.addAll(other, planImport(works, await catalog.readAll(other)).additions);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(await catalog.readAll(other)).toEqual(tricky);
  expect(planImport(works, await catalog.readAll(other)).additions).toEqual([]);
  expect([await count('authors'), await count('publishers'), await count('series')]).toEqual([2, 1, 2]);
  expect(await search('blacksad')).toEqual(['Âme rouge']);
});

it('n’ajoute rien si une œuvre échoue', async () => {
  const { catalog, count } = await setupCatalog();
  await expect(catalog.addAll(MES_BD, [work(), work({ rating: 9 })])).rejects.toThrow();
  expect(await count('editions')).toBe(0);
});
