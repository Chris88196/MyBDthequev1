import { toMatch } from '@/database/search/searchQuery';

import type { CollectionQuery } from '@/types/catalog';

import { book, MES_BD, setupCatalog } from '../../../../test/catalog';

it('crée un livre complet et le relit', async () => {
  const { catalog, files, count, onChange } = await setupCatalog();
  const input = book({ isbn: '2205059254', summary: 'Une enquête.' });
  const id = await catalog.create(input, 'photo');
  const saved = (await catalog.get(id))!;
  expect(saved).toEqual({ ...input, id, collection: 'Mes BD', rating: null, lastSyncedAt: null, syncFailed: false, cover: expect.anything() });
  expect([...files]).toEqual([saved.cover!.relativePath]);
  expect(await count('copies')).toBe(1);
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('modifie tous les champs et réutilise auteurs et éditeurs', async () => {
  const { catalog, count, search } = await setupCatalog();
  const id = await catalog.create(book(), null);
  await catalog.create(book({ title: 'Autre', authors: ['juan diaz canales'], publisher: 'DARGAUD' }), null);
  expect([await count('authors'), await count('publishers')]).toEqual([2, 1]);
  const changed = { collectionId: MES_BD, title: 'Nouveau', series: 'Tintin', volume: 3, authors: ['Hergé'], publisher: 'Casterman', year: 1950, isbn: '9782205059250', summary: 'Texte' };
  await catalog.update(id, changed, { kind: 'keep' });
  expect(await catalog.get(id)).toEqual({ ...changed, id, collection: 'Mes BD', rating: null, lastSyncedAt: null, syncFailed: false, cover: null });
  expect(await search('herge')).toEqual(['Nouveau']);
  expect(await search('guarnido')).toEqual([]);
  expect([await count('authors'), await count('publishers')]).toEqual([2, 2]);
});

it("corrige l'orthographe d'un nom déjà lié, sans laisser une autre fiche l'altérer", async () => {
  const { catalog, count } = await setupCatalog();
  const id = await catalog.create(book({ authors: ['Herge'], publisher: 'Editions Moulinsart' }), null);
  await catalog.update(id, book({ authors: ['Hergé'], publisher: 'Éditions Moulinsart' }), { kind: 'keep' });
  const other = await catalog.create(book(), null);
  await catalog.update(other, book({ authors: ['HERGE'], publisher: 'EDITIONS MOULINSART' }), { kind: 'keep' });
  for (const each of [id, other]) {
    expect(await catalog.get(each)).toMatchObject({ authors: ['Hergé'], publisher: 'Éditions Moulinsart' });
  }
  expect([await count('authors'), await count('publishers')]).toEqual([1, 1]);
});

it('remplace puis retire la couverture sans laisser de fichier', async () => {
  const { catalog, files, count } = await setupCatalog();
  const id = await catalog.create(book(), 'a');
  const before = (await catalog.get(id))!.cover!;
  await catalog.update(id, book(), { kind: 'replace', uri: 'b' });
  const after = (await catalog.get(id))!.cover!;
  expect(after.id).not.toBe(before.id);
  expect([...files]).toEqual([after.relativePath]);
  await catalog.update(id, book(), { kind: 'remove' });
  expect((await catalog.get(id))!.cover).toBeNull();
  expect([files.size, await count('images')]).toEqual([0, 0]);
});

it('supprime un livre et tout ce qui en dépend', async () => {
  const { catalog, count, files } = await setupCatalog();
  await catalog.delete(await catalog.create(book({ series: 'Blacksad', volume: 3 }), 'a'));
  for (const table of ['works', 'editions', 'copies', 'images', 'authors', 'publishers', 'series', 'series_entries', 'search_documents']) {
    expect([table, await count(table)]).toEqual([table, 0]);
  }
  expect(files.size).toBe(0);
});

it('refuse de supprimer un livre prêté', async () => {
  const { catalog, db, count } = await setupCatalog();
  const id = await catalog.create(book(), null);
  await db.run("INSERT INTO borrowers VALUES ('00000000-0000-4000-8000-0000000000aa', 'Alex', NULL, 1, 'x', 'x')");
  await db.run(
    `INSERT INTO loans SELECT '00000000-0000-4000-8000-0000000000ab', id, '00000000-0000-4000-8000-0000000000aa',
      '2026-01-01', NULL, '2026-01-02', NULL, 'x', 'x' FROM copies`);
  await expect(catalog.delete(id)).rejects.toThrow('liés à cette œuvre');
  expect(await count('copies')).toBe(1);
});

it('garde les fiches détaillées créées avec la version 0.2.0', async () => {
  const { catalog, db, count } = await setupCatalog();
  const first = await catalog.create(book(), null);
  // Seconde édition de la même œuvre, date complète, deux rôles pour un même auteur.
  await db.run("UPDATE editions SET publication_date = '2005-11-03'");
  await db.run("INSERT INTO work_authors SELECT work_id, author_id, 'ARTIST', 5 FROM work_authors");
  const second = '00000000-0000-4000-8000-0000000000ba';
  await db.run(
    `INSERT INTO editions (id, work_id, title, created_at, updated_at) SELECT ?, work_id, 'Red Soul', 'x', 'x' FROM editions`, [second]);
  expect((await catalog.get(first))!.authors).toEqual(['Juan Díaz Canales', 'Juanjo Guarnido']);
  await catalog.update(first, book({ summary: 'Ajouté' }), { kind: 'keep' });
  expect(await db.all('SELECT publication_date AS d FROM editions WHERE id = ?', [first])).toEqual([{ d: '2005-11-03' }]);
  await catalog.delete(first);
  expect((await catalog.get(second))!.title).toBe('Red Soul');
  expect(await count('works')).toBe(1);
});

it('cherche sans accents dans le titre, l’auteur, l’éditeur et l’ISBN', async () => {
  const { catalog, search } = await setupCatalog();
  await catalog.create(book({ isbn: '2205059254' }), null);
  await catalog.create(book({ title: "L'Œuvre au noir", authors: ['Marguerite Yourcenar'], publisher: 'Gallimard' }), null);
  for (const text of ['ame', 'ÂME ROU', 'rouge guarnido', 'darg', '2205059254', '978-2-205-05925-0', '978-2-205', '97822050']) {
    expect([text, await search(text)]).toEqual([text, ['Âme rouge']]);
  }
  for (const text of ['oeuvre', 'l’œuvre', "l'oeuvre au", 'yourcenar noir']) {
    expect([text, await search(text)]).toEqual([text, ["L'Œuvre au noir"]]);
  }
  for (const text of ['ouge', 'ame yourcenar', '"', '* OR', '???']) expect([text, await search(text)]).toEqual([text, []]);
  expect(await search('  ')).toHaveLength(2);
  expect([await catalog.count({ collectionId: MES_BD, search: 'ame', collapsed: false }), await catalog.count({ collectionId: MES_BD, search: '', collapsed: false }), await catalog.count({ collectionId: MES_BD, search: '?', collapsed: false })]).toEqual([1, 2, 0]);
  expect(toMatch('NEAR(a b)')).toBe('"near"* "a"* "b"*');
});

it('trie et pagine la collection', async () => {
  const { catalog } = await setupCatalog();
  await catalog.create(book({ title: 'Zorro', year: 1990, authors: ['Abel'] }), null);
  await catalog.create(book({ title: 'Âme', year: null, authors: [] }), null);
  await catalog.create(book({ title: 'blacksad', year: 2005, authors: ['Émile', 'Zoé'] }), null);
  const titles = async (sort: 'TITLE' | 'AUTHOR' | 'YEAR' | 'ADDED_AT', offset = 0, limit = 10, reversed = false) =>
    (await catalog.list({ collectionId: MES_BD, search: '', sort, reversed, collapsed: false }, offset, limit)).map((item) => item.title);
  expect(await titles('TITLE')).toEqual(['Âme', 'blacksad', 'Zorro']);
  expect(await titles('AUTHOR')).toEqual(['Zorro', 'blacksad', 'Âme']);
  expect(await titles('YEAR')).toEqual(['blacksad', 'Zorro', 'Âme']);
  expect(await titles('ADDED_AT')).toEqual(['blacksad', 'Âme', 'Zorro']);
  expect(await titles('TITLE', 1, 1)).toEqual(['blacksad']);
  // À l'envers, ce qui n'a ni auteur ni année reste à la fin.
  expect(await titles('TITLE', 0, 10, true)).toEqual(['Zorro', 'blacksad', 'Âme']);
  expect(await titles('AUTHOR', 0, 10, true)).toEqual(['blacksad', 'Zorro', 'Âme']);
  expect(await titles('YEAR', 0, 10, true)).toEqual(['Zorro', 'blacksad', 'Âme']);
  expect((await catalog.list({ collectionId: MES_BD, search: '', sort: 'YEAR', reversed: false, collapsed: false }, 0, 1))[0]!.authors).toBe('Émile, Zoé');
});

it('découpe la liste comme elle est triée', async () => {
  const { catalog } = await setupCatalog();
  const add = (title: string, author: string | null, year: number | null, series: string | null = null, volume: number | null = null) =>
    catalog.create(book({ title, authors: author ? [author] : [], year, series, volume }), null);
  await add('1984', 'George Orwell', 1949);
  await add('Écume', 'Boris Vian', 1947);
  await add('Dix', 'Jean Van Hamme', 1980, 'Thorgal', 10);
  await add('Deux', 'Jean Van Hamme', 1980, 'Thorgal', 2);
  await add('« Zut »', null, null, 'Élise', 1);
  await add('Ωmega', 'Zep', 2001);
  const sections = async (sort: CollectionQuery['sort'], reversed = false, collapsed = false, search = '') => {
    const query = { collectionId: MES_BD, search, sort, reversed, collapsed };
    const found = await catalog.sections(query);
    expect(found.reduce((sum, { count }) => sum + count, 0)).toBe(await catalog.count(query));
    return found.map(({ label, count }) => `${label}:${count}`).join(' ');
  };
  expect(await sections('TITLE')).toBe('#:1 D:2 E:1 Autres:2');
  expect(await sections('TITLE', true)).toBe('Autres:2 E:1 D:2 #:1');
  expect(await sections('AUTHOR')).toBe('O:1 V:3 Z:1 Sans auteur:1');
  expect(await sections('AUTHOR', true)).toBe('Z:1 V:3 O:1 Sans auteur:1');
  expect(await sections('YEAR')).toBe('2001:1 1980:2 1949:1 1947:1 Sans année:1');
  expect(await sections('YEAR', true)).toBe('1947:1 1949:1 1980:2 2001:1 Sans année:1');
  expect(await sections('SERIES')).toBe('E:1 T:2 Sans série:3');
  expect(await sections('TITLE', false, true)).toBe('#:1 E:1 T:1 Autres:2');
  expect(await sections('SERIES', true, true)).toBe('T:1 E:1 Sans série:3');
  expect(await sections('AUTHOR', false, true)).toBe('O:1 V:2 Z:1 Sans auteur:1');
  expect(await sections('YEAR', false, true)).toBe('2001:1 1980:1 1949:1 1947:1 Sans année:1');
  expect(await sections('ADDED_AT')).toBe(':6');
  expect(await sections('TITLE', false, false, 'thorgal')).toBe(':2');
  // Chaque section commence bien là où la liste change de lettre.
  const items = await catalog.list({ collectionId: MES_BD, search: '', sort: 'YEAR', reversed: false, collapsed: false }, 0, 9);
  expect(items.map((item) => item.year)).toEqual([2001, 1980, 1980, 1949, 1947, null]);
});

it('signale un ISBN déjà connu et propose les noms existants', async () => {
  const { catalog } = await setupCatalog();
  const id = await catalog.create(book({ isbn: '9782205059250' }), null);
  expect(await catalog.findByIsbn('2205059254')).toEqual([{ id, title: 'Âme rouge', collectionId: MES_BD, collection: 'Mes BD' }]);
  expect(await catalog.suggest('authors', ' guar')).toEqual(['Juanjo Guarnido']);
  expect(await catalog.suggest('publishers', 'darg')).toEqual(['Dargaud']);
});

it('range les livres par série et suit les changements', async () => {
  const { catalog, count, search } = await setupCatalog();
  const add = (title: string, series: string | null, volume: number | null) => catalog.create(book({ title, series, volume }), null);
  const third = await add('Âme rouge', 'Blacksad', 3);
  await add('Quelque part', 'blacksad', 1);
  await add('Quelque part, luxe', 'Blacksad', 1);
  const extra = await add('Les dessous', 'Blacksad', null);
  await add('Seul', null, null);
  await add('Le lac', 'Élise', 0);
  const [blacksad, elise] = await catalog.listSeries();
  expect(blacksad).toMatchObject({ name: 'Blacksad', books: 4, volumes: [1, 3] });
  expect(elise).toMatchObject({ name: 'Élise', books: 1, volumes: [0] });
  expect((await catalog.seriesBooks(blacksad!.id, MES_BD)).map((item) => [item.title, item.volume])).toEqual([
    ['Quelque part', 1], ['Quelque part, luxe', 1], ['Âme rouge', 3], ['Les dessous', null],
  ]);
  expect(await catalog.get(third)).toMatchObject({ series: 'Blacksad', volume: 3 });
  expect(await search('blacksad 3')).toEqual(['Âme rouge']);

  await catalog.update(third, book({ title: 'Âme rouge', series: 'Blacksad', volume: 4 }), { kind: 'keep' });
  await catalog.update(extra, book({ title: 'Les dessous' }), { kind: 'keep' });
  expect((await catalog.listSeries())[0]).toMatchObject({ books: 3, volumes: [1, 4] });
  expect(await catalog.get(extra)).toMatchObject({ series: null, volume: null });
  expect(await count('series_entries')).toBe(3);
  expect(await catalog.suggest('series', 'eli')).toEqual(['Élise']);
});

it('trie par série puis par tome, les livres sans série à la fin', async () => {
  const { catalog } = await setupCatalog();
  const add = (title: string, series: string | null, volume: number | null) => catalog.create(book({ title, series, volume }), null);
  await add('Abel', null, null);
  await add('Dix', 'Thorgal', 10);
  await add('Deux', 'Thorgal', 2);
  await add('Hors-série', 'Thorgal', null);
  await add('Le lac', 'Élise', 1);
  await add('Zoé', null, null);
  await add('Ombres', 'blacksad', 1);
  const titles = async (offset: number, limit: number, search = '', reversed = false) =>
    (await catalog.list({ collectionId: MES_BD, search, sort: 'SERIES', reversed, collapsed: false }, offset, limit)).map((item) => item.title);
  const all = ['Ombres', 'Le lac', 'Deux', 'Dix', 'Hors-série', 'Abel', 'Zoé'];
  expect(await titles(0, 50)).toEqual(all);
  expect([...(await titles(0, 3)), ...(await titles(3, 3)), ...(await titles(6, 3))]).toEqual(all);
  expect(await titles(0, 50, 'thorgal')).toEqual(['Deux', 'Dix', 'Hors-série']);
  const back = ['Dix', 'Deux', 'Hors-série', 'Le lac', 'Ombres', 'Zoé', 'Abel'];
  expect(await titles(0, 50, '', true)).toEqual(back);
  expect([...(await titles(0, 4, '', true)), ...(await titles(4, 4, '', true))]).toEqual(back);
});

it('note un livre de 0 à 5, sans confondre zéro et « pas noté »', async () => {
  const { catalog } = await setupCatalog();
  const id = await catalog.create(book(), null);
  const rating = async () => [(await catalog.get(id))!.rating, (await catalog.list({ collectionId: MES_BD, search: '', sort: 'TITLE', reversed: false, collapsed: false }, 0, 1))[0]!.rating];
  expect(await rating()).toEqual([null, null]);
  for (const value of [5, 0, null, 3]) {
    await catalog.setRating(id, value);
    expect(await rating()).toEqual([value, value]);
  }
  await expect(catalog.setRating(id, 6)).rejects.toThrow();
  await catalog.update(id, book({ title: 'Modifié' }), { kind: 'keep' });
  expect(await rating()).toEqual([3, 3]);
  await catalog.delete(id);
  expect(await catalog.get(id)).toBeNull();
});

it('réunit les séries d’au moins deux œuvres, sauf pendant une recherche', async () => {
  const { catalog, collections } = await setupCatalog();
  const jean = await collections.create('Collection de Jean');
  const add = (title: string, series: string | null, volume: number | null, year: number | null = null, collectionId = MES_BD) =>
    catalog.create(book({ title, series, volume, year, authors: series ? ['Zep'] : [], collectionId }), volume === 2 ? 'photo' : null);
  await add('Abel', null, null, 1980);
  await add('Dix', 'Élise', 10, 2001);
  await add('Deux', 'Élise', 2, 1999);
  await add('Seul', 'Thorgal', 1, 2010);
  await add('Ailleurs', 'Thorgal', 2, 2011, jean);
  const list = async (sort: CollectionQuery['sort'], reversed = false, search = '') => {
    const query = { collectionId: MES_BD, search, sort, reversed, collapsed: true };
    const items = await catalog.list(query, 0, 50);
    expect(await catalog.count(query)).toBe(items.length);
    expect([...(await catalog.list(query, 0, 1)), ...(await catalog.list(query, 1, 9))]).toEqual(items);
    return items.map(({ title, grouped }) => (grouped ? `${title} ×${grouped}` : title));
  };
  expect(await list('TITLE')).toEqual(['Abel', 'Élise ×2', 'Seul']);
  expect(await list('TITLE', true)).toEqual(['Seul', 'Élise ×2', 'Abel']);
  expect(await list('SERIES')).toEqual(['Élise ×2', 'Seul', 'Abel']);
  expect(await list('SERIES', true)).toEqual(['Seul', 'Élise ×2', 'Abel']);
  expect(await list('AUTHOR')).toEqual(['Élise ×2', 'Seul', 'Abel']);
  expect(await list('YEAR')).toEqual(['Seul', 'Élise ×2', 'Abel']);
  expect((await list('ADDED_AT')).toSorted()).toEqual(['Abel', 'Seul', 'Élise ×2']);
  expect(await list('TITLE', false, 'elise')).toEqual(['Deux', 'Dix']);
  const [, group] = await catalog.list({ collectionId: MES_BD, search: '', sort: 'TITLE', reversed: false, collapsed: true }, 0, 50);
  expect(group!.cover).not.toBeNull();
  expect((await catalog.getSeries(group!.id, MES_BD))!.name).toBe('Élise');
});

it('trie par note, sépare les séries par leur meilleure note, et nomme l’auteur d’une série réunie', async () => {
  const { catalog } = await setupCatalog();
  const add = async (title: string, rating: number | null, series: string | null = null, authors = ['Zep']) => {
    const id = await catalog.create(book({ title, series, volume: series ? 1 : null, authors }), null);
    if (rating !== null) await catalog.setRating(id, rating);
  };
  await add('Bon', 4);
  await add('Sans avis', null);
  await add('Nul', 0);
  await add('Un', 2, 'Thorgal', ['Jean Van Hamme', 'Rosinski']);
  await add('Deux', 5, 'Thorgal', ['Yves Sente']);
  const query = { collectionId: MES_BD, search: '', sort: 'RATING' as const, reversed: false, collapsed: false };
  const titles = async (extra: object) => (await catalog.list({ ...query, ...extra }, 0, 9)).map(({ title }) => title);
  const labels = async (extra: object) => (await catalog.sections({ ...query, ...extra })).map(({ label, count }) => `${label}:${count}`);
  expect(await titles({})).toEqual(['Deux', 'Bon', 'Un', 'Nul', 'Sans avis']);
  expect(await labels({})).toEqual(['5 ★:1', '4 ★:1', '2 ★:1', '0 ★:1', 'Sans note:1']);
  expect(await titles({ reversed: true })).toEqual(['Nul', 'Un', 'Bon', 'Deux', 'Sans avis']);
  expect(await titles({ collapsed: true })).toEqual(['Thorgal', 'Bon', 'Nul', 'Sans avis']);
  expect(await labels({ collapsed: true })).toEqual(['5 ★:1', '4 ★:1', '0 ★:1', 'Sans note:1']);
  const byAuthor = await catalog.list({ ...query, sort: 'AUTHOR', collapsed: true }, 0, 9);
  // « Sente » vient avant « Van Hamme ».
  expect(byAuthor.map(({ title, authors }) => [title, authors])[0]).toEqual(['Thorgal', 'Yves Sente']);
});
