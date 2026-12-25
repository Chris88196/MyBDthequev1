import { book, setupCatalog } from '../../../test/catalog';

import { fillGaps, mergeEdit } from './missing';

const found = { title: 'Autre titre', series: "Une aventure d'Astérix", volume: 4, authors: ['Goscinny'], publisher: 'Hachette', year: 1999, summary: 'Résumé.' };

it('ne remplit que les champs vides', () => {
  const empty = book({ authors: [], publisher: null, year: null });
  expect(fillGaps(empty, found, [])).toEqual({
    book: { ...empty, authors: ['Goscinny'], publisher: 'Hachette', year: 1999, summary: 'Résumé.', series: "Une aventure d'Astérix", volume: 4 },
    filled: ['authors', 'publisher', 'year', 'summary', 'series', 'volume'],
  });
  const full = book({ series: 'Blacksad', volume: 3, summary: 'À moi.' });
  expect(fillGaps(full, found, [])).toEqual({ book: full, filled: [] });
});

it('reprend le nom d’une série connue, et le tome de la même série seulement', () => {
  expect(fillGaps(book(), found, ['Thorgal', 'Astérix']).book).toMatchObject({ series: 'Astérix', volume: 4 });
  expect(fillGaps(book({ series: 'Astérix' }), found, []).book).toMatchObject({ series: 'Astérix', volume: 4 });
  expect(fillGaps(book({ series: 'Thorgal' }), found, []).book).toMatchObject({ series: 'Thorgal', volume: null });
});

it('garde ce qui a été trouvé pendant une saisie, sauf ce qui a été modifié à la main', () => {
  const opened = book();
  const current = { ...opened, summary: 'Trouvé.', series: 'Blacksad', volume: 3, year: 2006 };
  expect(mergeEdit({ ...opened, title: 'Corrigé', year: 1990 }, opened, current)).toEqual({ ...current, title: 'Corrigé', year: 1990 });
  expect(mergeEdit({ ...opened, series: 'Autre' }, opened, current)).toMatchObject({ series: 'Autre', volume: null });
});

it('complète la fiche en base et enregistre une saisie ouverte avant', async () => {
  const { catalog, count, search } = await setupCatalog();
  const id = await catalog.create(book({ series: 'Astérix' }), null);
  const opened = (await catalog.get(id))!;
  expect(await catalog.fillMissing(id, found)).toEqual(['summary', 'volume']);
  expect(await count('series_entries')).toBe(1);
  await catalog.update(id, { ...book({ series: 'Astérix' }), title: 'Corrigé' }, { kind: 'keep' }, opened);
  expect(await catalog.get(id)).toMatchObject({ title: 'Corrigé', summary: 'Résumé.', series: 'Astérix', volume: 4 });
  expect(await search('corrige')).toEqual(['Corrigé']);
  expect(await catalog.fillMissing('00000000-0000-4000-8000-00000000dead', found)).toBeNull();
});
