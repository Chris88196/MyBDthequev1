import { book, MES_BD, setupCatalog } from '../../../test/catalog';

it('crée, renomme et supprime une collection, sans doublon de nom', async () => {
  const { collections, onChange } = await setupCatalog();
  expect(await collections.list()).toEqual([{ id: MES_BD, name: 'Mes BD', books: 0 }]);
  await expect(collections.delete(MES_BD)).rejects.toThrow('au moins une collection');
  const jean = await collections.create('Collection de Jean');
  await expect(collections.create('mes bd')).rejects.toThrow('déjà « Mes BD »');
  await expect(collections.rename(jean, 'MES BD')).rejects.toThrow('déjà « Mes BD »');
  await collections.rename(MES_BD, 'Mes bédés');
  await collections.rename(MES_BD, 'Mes Bédés'); // corriger la casse de son propre nom
  expect((await collections.list()).map(({ name }) => name)).toEqual(['Mes Bédés', 'Collection de Jean']);
  await collections.delete(jean);
  expect((await collections.list()).map(({ id }) => id)).toEqual([MES_BD]);
  await expect(collections.rename(jean, 'Autre')).rejects.toThrow('n’existe plus');
  expect(onChange).toHaveBeenCalledTimes(4);
});

it('sépare les œuvres, la recherche et les séries, et déplace une œuvre', async () => {
  const { catalog, collections, count } = await setupCatalog();
  const jean = await collections.create('Collection de Jean');
  const add = (collectionId: string, title: string, volume: number) =>
    catalog.create(book({ collectionId, title, series: 'Blacksad', volume }), 'photo');
  await add(MES_BD, 'Quelque part', 1);
  const moved = await add(MES_BD, 'Arctic-Nation', 2);
  // La même œuvre dans deux collections : deux enregistrements.
  const twin = await add(jean, 'Arctic-Nation', 2);
  await add(jean, 'Âme rouge', 3);

  const titles = async (collectionId: string, sort: 'TITLE' | 'SERIES', search = '') => {
    const items = await catalog.list({ collectionId, search, sort, reversed: false, collapsed: false }, 0, 50);
    expect(await catalog.count({ collectionId, search, collapsed: false })).toBe(items.length);
    return items.map(({ title }) => title);
  };
  expect(await titles(MES_BD, 'SERIES')).toEqual(['Quelque part', 'Arctic-Nation']);
  expect(await titles(jean, 'TITLE')).toEqual(['Âme rouge', 'Arctic-Nation']);
  expect(await titles(MES_BD, 'TITLE', 'rouge')).toEqual([]);
  expect(await titles(jean, 'SERIES', 'rouge')).toEqual(['Âme rouge']);
  expect(await titles(MES_BD, 'TITLE', '?')).toEqual([]);

  const series = async (id?: string) => (await catalog.listSeries(id)).map(({ books, volumes }) => [books, volumes]);
  expect([await series(MES_BD), await series(jean), await series()]).toEqual([[[2, [1, 2]]], [[2, [2, 3]]], [[4, [1, 2, 3]]]]);
  // Sans vignette propre, la série prend une couverture de la collection affichée.
  const [shown] = await catalog.listSeries(jean);
  expect(shown!.cover).toEqual((await catalog.get(twin))!.cover);
  expect((await catalog.seriesBooks(shown!.id, jean)).map(({ title }) => title)).toEqual(['Arctic-Nation', 'Âme rouge']);

  await catalog.setRating(moved, 4);
  await catalog.update(moved, book({ collectionId: jean, title: 'Arctic-Nation', series: 'Blacksad', volume: 2 }), { kind: 'keep' });
  expect(await catalog.get(moved)).toMatchObject({ collection: 'Collection de Jean', rating: 4, volume: 2, cover: expect.anything() });
  expect((await catalog.get(twin))!.rating).toBeNull();
  expect((await collections.list()).map(({ books }) => books)).toEqual([1, 3]);
  expect(await series(MES_BD)).toEqual([[1, [1]]]);
  await expect(collections.delete(jean)).rejects.toThrow('contient encore des œuvres');
  expect([await count('editions'), await count('series')]).toEqual([4, 1]);
  expect(await catalog.getSeries(shown!.id, 'absente')).toBeNull();
});

it('change l’ordre des collections, sans effet au bout de la liste', async () => {
  const { collections } = await setupCatalog();
  const jean = await collections.create('Jean');
  const livres = await collections.create('Livres');
  const names = async () => (await collections.list()).map(({ name }) => name);
  await collections.move(livres, -1);
  expect(await names()).toEqual(['Mes BD', 'Livres', 'Jean']);
  await collections.move(MES_BD, 1);
  expect(await names()).toEqual(['Livres', 'Mes BD', 'Jean']);
  await collections.move(livres, -1);
  await collections.move(jean, 1);
  expect(await names()).toEqual(['Livres', 'Mes BD', 'Jean']);
  await collections.delete(MES_BD);
  await collections.create('Zoé');
  expect(await names()).toEqual(['Livres', 'Jean', 'Zoé']);
});
