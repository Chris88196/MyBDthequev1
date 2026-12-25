import type { SeriesFacts } from '@/services/lookup/seriesLookup';

import { book, MES_BD, setupCatalog } from '../../../test/catalog';

import { updateBook, updateOneSeries, type UpdateReport } from './updateItem';

async function setup() {
  const base = await setupCatalog();
  const { catalog } = base;
  const add = (series: string, volume: number, cover: string | null = null) => catalog.create(book({ series, volume }), cover);
  const update = async (answers: Record<string, Partial<SeriesFacts> | Error>) => {
    const reports: UpdateReport[] = [];
    const findSeries = jest.fn(async (name: string) => {
      const answer = answers[name];
      if (answer instanceof Error) throw answer;
      return { total: null, atLeast: false, wikipediaUrl: null, pictureUri: null, incomplete: false, ...answer };
    });
    for (const each of await catalog.listSeries()) reports.push(await updateOneSeries(each, catalog, { findSeries }));
    return { reports, findSeries };
  };
  const series = async (name: string) => (await catalog.listSeries()).find((item) => item.name === name)!;
  return { ...base, add, update, series };
}

it('enregistre vignette et nombre d’albums, et distingue « introuvable » de « sans réponse »', async () => {
  const { add, update, series } = await setup();
  for (const name of ['A', 'B', 'C']) await add(name, 1);
  const { reports } = await update({ A: { incomplete: true }, B: { total: 7, pictureUri: 'file:///b.jpg' } });
  expect(reports.map(({ title, outcome, text }) => [title, outcome, text])).toEqual([
    ['A', 'retry', 'Une source n’a pas répondu'],
    ['B', 'updated', '7 albums, vignette ajoutée'],
    ['C', 'unchanged', 'Nombre d’albums introuvable, aucune vignette trouvée'],
  ]);
  expect(await series('B')).toMatchObject({ total: 7, picture: expect.anything() });
  expect(await series('C')).toMatchObject({ total: null, picture: null });
  await expect(update({ A: new Error('panne') })).rejects.toThrow('panne');
});

it('garde la vignette choisie à la main et ne cherche pas à la remplacer', async () => {
  const { add, update, series, catalog, files, count } = await setup();
  await add('A', 1);
  const { id } = await series('A');
  await catalog.replaceSeriesPicture(id, 'file:///1.jpg');
  await catalog.replaceSeriesPicture(id, 'file:///2.jpg');
  expect([files.size, await count('images')]).toEqual([1, 1]);
  const chosen = (await series('A')).picture;
  const { reports, findSeries } = await update({ A: { total: 3 } });
  expect(findSeries).toHaveBeenCalledWith('A', false);
  expect(reports[0]).toMatchObject({ outcome: 'updated', text: '3 albums, vignette gardée' });
  await expect(catalog.addSeriesPicture(id, 'file:///3.jpg')).rejects.toThrow('changée');
  expect((await series('A')).picture).toEqual(chosen);
  expect([files.size, await count('images')]).toEqual([1, 1]);
});

it('ne baisse un nombre connu que sur une réponse sûre', async () => {
  const { add, update, series } = await setup();
  await add('A', 1);
  await update({ A: { total: 30 } });
  await update({ A: { total: 28, atLeast: true } });
  expect((await series('A')).total).toBe(30);
  await update({ A: { total: 29 } });
  expect((await series('A')).total).toBe(29);
  await update({});
  expect((await series('A')).total).toBe(29);
});

it('montre à défaut la couverture du premier livre, et efface la vignette avec la série', async () => {
  const { add, series, catalog, files, count } = await setup();
  const third = await add('A', 3, 'photo 3');
  const second = await add('A', 2, 'photo 2');
  const { id } = await series('A');
  expect(await series('A')).toMatchObject({ picture: null, cover: (await catalog.get(second))!.cover });
  await catalog.replaceSeriesPicture(id, 'file:///v.jpg');
  expect((await series('A')).cover).toEqual((await series('A')).picture);
  await catalog.delete(second);
  expect((await series('A')).picture).not.toBeNull();
  await catalog.update(third, book({ series: null }), { kind: 'keep' });
  expect(await count('series')).toBe(0);
  expect([files.size, await count('images')]).toEqual([1, 1]);
});

it('garde le nombre corrigé à la main, jusqu’à ce qu’on l’efface', async () => {
  const { add, update, series, catalog } = await setup();
  await add('Gaston', 1);
  const { id } = await series('Gaston');
  await catalog.setManualTotal(id, 24);
  const { reports } = await update({ Gaston: { total: 19, wikipediaUrl: 'https://fr.wikipedia.org/wiki/Gaston' } });
  expect(reports[0]!.text).toBe('24 albums (corrigé à la main), aucune vignette trouvée');
  expect(await series('Gaston')).toMatchObject({ total: 24, totalIsManual: true, wikipediaUrl: 'https://fr.wikipedia.org/wiki/Gaston' });
  await catalog.setManualTotal(id, null);
  expect(await series('Gaston')).toMatchObject({ total: null, totalIsManual: false });
  await update({ Gaston: { total: 19 } });
  expect(await series('Gaston')).toMatchObject({ total: 19, wikipediaUrl: 'https://fr.wikipedia.org/wiki/Gaston' });
});

it('complète une œuvre, sans chercher une couverture qu’elle a déjà', async () => {
  const { catalog, files, count } = await setup();
  const isbn = '9782205059250';
  const bare = await catalog.create(book({ isbn }), null);
  const covered = await catalog.create(book({ isbn, summary: 'Écrit.' }), 'photo');
  const without = await catalog.create(book(), null);
  const findMissing = jest.fn(async (_isbn: string, needsCover: boolean) => ({
    book: { title: 'x', series: null, volume: null, authors: [], publisher: null, year: 1990, summary: 'Trouvé.' },
    coverUri: needsCover ? 'file:///c.jpg' : null, incomplete: !needsCover,
  }));
  const update = (id: string) => updateBook(id, catalog, { findMissing });
  expect(await update(bare)).toMatchObject({ outcome: 'updated', text: 'Ajouté : résumé, couverture' });
  expect(await catalog.get(bare)).toMatchObject({ year: 2005, summary: 'Trouvé.', cover: expect.anything() });
  expect(await update(covered)).toMatchObject({ outcome: 'retry', text: 'Une source n’a pas répondu' });
  expect(await catalog.get(covered)).toMatchObject({ summary: 'Écrit.' });
  expect(await update(without)).toMatchObject({ outcome: 'unchanged', text: 'Pas d’ISBN : recherche impossible' });
  expect(findMissing.mock.calls.map(([, needsCover]) => needsCover)).toEqual([true, false]);
  expect([files.size, await count('images')]).toEqual([2, 2]);
  await catalog.delete(without);
  expect(await update(without)).toBeNull();
});

it('ne propose que les œuvres incomplètes ayant un ISBN, avec leur collection', async () => {
  const { catalog, collections } = await setup();
  const jean = await collections.create('Jean');
  const complete = { series: 'S', volume: 1, summary: 'x', isbn: '9782205059250' };
  await catalog.create(book({ title: 'Complète', ...complete }), 'photo');
  const ids = [
    await catalog.create(book({ title: 'A', ...complete }), null),
    await catalog.create(book({ title: 'B', ...complete, authors: [] }), 'photo'),
    await catalog.create(book({ title: 'C', ...complete, volume: null }), 'photo'),
  ];
  const other = await catalog.create(book({ title: 'D', isbn: '9782205059250', collectionId: jean }), null);
  await catalog.create(book({ title: 'E, sans ISBN' }), null);
  expect(await catalog.listIncomplete(null)).toEqual([...ids.map((id) => ({ id, collectionId: MES_BD })), { id: other, collectionId: jean }]);
});
