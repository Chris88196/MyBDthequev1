import type { SeriesFacts } from '@/services/lookup/seriesLookup';

import { book, setupCatalog } from '../../../../test/catalog';

import { updateSeries, type SeriesReport } from './seriesUpdate';

async function setup() {
  const base = await setupCatalog();
  const { catalog } = base;
  const add = (series: string, volume: number, cover: string | null = null) => catalog.create(book({ series, volume }), cover);
  const update = async (answers: Record<string, Partial<SeriesFacts> | Error>) => {
    const reports: SeriesReport[] = [];
    const findSeries = jest.fn(async (name: string) => {
      const answer = answers[name];
      if (answer instanceof Error) throw answer;
      return { total: null, atLeast: false, wikipediaUrl: null, pictureUri: null, ...answer };
    });
    await updateSeries(
      await catalog.listSeries(), { findSeries, saveFacts: catalog.setSeriesFacts, addPicture: catalog.addSeriesPicture },
      (report) => reports.push(report), () => false,
    );
    return { reports, findSeries };
  };
  const series = async (name: string) => (await catalog.listSeries()).find((item) => item.name === name)!;
  return { ...base, add, update, series };
}

it('enregistre vignette et nombre d’albums, et continue après un échec', async () => {
  const { add, update, series } = await setup();
  for (const name of ['A', 'B', 'C']) await add(name, 1);
  const { reports } = await update({ A: new Error('panne'), B: { total: 7, pictureUri: 'file:///b.jpg' } });
  expect(reports).toEqual([
    expect.objectContaining({ title: 'A', total: null, error: 'panne' }),
    expect.objectContaining({ title: 'B', total: 7, picture: 'added' }),
    expect.objectContaining({ title: 'C', total: null, picture: 'none' }),
  ]);
  expect(await series('B')).toMatchObject({ total: 7, picture: expect.anything() });
  expect(await series('C')).toMatchObject({ total: null, picture: null });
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
  expect(reports[0]).toMatchObject({ picture: 'kept', total: 3 });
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
  expect(reports[0]).toMatchObject({ total: 24, manual: true });
  expect(await series('Gaston')).toMatchObject({ total: 24, totalIsManual: true, wikipediaUrl: 'https://fr.wikipedia.org/wiki/Gaston' });
  await catalog.setManualTotal(id, null);
  expect(await series('Gaston')).toMatchObject({ total: null, totalIsManual: false });
  await update({ Gaston: { total: 19 } });
  expect(await series('Gaston')).toMatchObject({ total: 19, wikipediaUrl: 'https://fr.wikipedia.org/wiki/Gaston' });
});
