import { book, setupCatalog } from '../../../../test/catalog';

import { searchCovers, type CoverReport } from './coverSearch';

it('ajoute les couvertures trouvées et rend compte de chaque livre', async () => {
  const { catalog } = await setupCatalog();
  await catalog.create(book({ title: 'A trouvé', isbn: '2800100303' }), null);
  await catalog.create(book({ title: 'B absent', isbn: '2205059254' }), null);
  await catalog.create(book({ title: 'C sans numéro' }), null);
  await catalog.create(book({ title: 'D panne', isbn: '9782800151557' }), null);
  await catalog.create(book({ title: 'E déjà fait', isbn: '9782800151557' }), 'photo');
  const reports: CoverReport[] = [];
  const findCover = jest.fn(async (isbn: string) => {
    if (isbn === '9782800151557') throw new Error('panne');
    return isbn === '2800100303' ? 'file:///c.jpg' : null;
  });
  await searchCovers(await catalog.listWithoutCover(), { findCover, addCover: catalog.addCover }, (r) => reports.push(r), () => false);
  expect(reports.map(({ title, outcome, detail }) => [title, outcome, detail])).toEqual([
    ['A trouvé', 'found', undefined], ['B absent', 'none', undefined], ['C sans numéro', 'noIsbn', undefined], ['D panne', 'failed', 'panne'],
  ]);
  expect((await catalog.listWithoutCover()).map(({ title }) => title)).toEqual(['B absent', 'C sans numéro', 'D panne']);
});

it('garde une couverture choisie pendant la recherche, sans laisser de fichier en trop', async () => {
  const { catalog, files, count } = await setupCatalog();
  const id = await catalog.create(book(), 'photo');
  await expect(catalog.addCover(id, 'file:///c.jpg')).rejects.toThrow('modifié');
  expect([files.size, await count('images')]).toEqual([1, 1]);
});

it('s’arrête à la demande', async () => {
  const books = [1, 2, 3].map((n) => ({ id: String(n), title: `Livre ${n}`, isbn: '2800100303' }));
  const reports: CoverReport[] = [];
  await searchCovers(books, { findCover: async () => null, addCover: jest.fn() }, (r) => reports.push(r), () => reports.length === 2);
  expect(reports).toHaveLength(2);
});
