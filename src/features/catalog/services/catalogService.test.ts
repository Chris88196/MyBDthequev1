import { copy, edition, setupCatalog, work } from '../../../../test/catalog';

const base = { edition: edition(), copy: copy(), coverUri: null };

it('crée une œuvre complète et la relit', async () => {
  const { catalog, files, onChange } = await setupCatalog();
  const id = await catalog.create({
    work: { input: work() }, edition: edition({ isbn: '2205059254' }), copy: copy({ purchasePriceCents: 1450 }), coverUri: 'photo',
  });
  const details = (await catalog.getEdition(id))!;
  expect(details.work).toEqual(work());
  expect(details.edition).toEqual({ ...edition({ isbn: '2205059254' }), title: 'Âme rouge' });
  expect(details.copies).toMatchObject([{ purchasePriceCents: 1450, availability: 'AVAILABLE' }]);
  expect([...files]).toEqual([details.cover!.relativePath]);
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('gère plusieurs éditions et exemplaires, et réutilise auteurs et éditeurs', async () => {
  const { catalog, count } = await setupCatalog();
  const first = await catalog.create({ ...base, work: { input: work() } });
  const { workId } = (await catalog.getEdition(first))!;
  const second = await catalog.create({
    work: { id: workId }, edition: edition({ publisher: 'DARGAUD', editionType: 'REISSUE' }), copy: copy(), coverUri: null,
  });
  await catalog.addCopy(second, copy());
  expect((await catalog.getEdition(first))!.otherEditions).toMatchObject([{ id: second, copyCount: 2 }]);
  await catalog.create({ ...base, work: { input: work({ title: 'Autre', authors: [{ name: 'juan diaz canales', role: 'AUTHOR' }] }) } });
  expect([await count('works'), await count('editions'), await count('copies')]).toEqual([2, 3, 4]);
  expect([await count('authors'), await count('publishers')]).toEqual([2, 1]);
});

it('indexe sans accents et suit les renommages', async () => {
  const { catalog, search } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work({ title: 'Cœur de Âme' }) }, edition: edition({ isbn: '2205059254' }) });
  expect(await search('"coeur" "ame"')).toEqual([id]);
  expect(await search('"9782205059250"')).toEqual([id]);
  expect(await search('"2205059254"')).toEqual([id]);
  const { workId } = (await catalog.getEdition(id))!;
  await catalog.updateWork(workId, work({ title: 'Nouveau', authors: [{ name: 'Hergé', role: 'AUTHOR' }] }));
  expect(await search('"herge"')).toEqual([id]);
  expect(await search('"guarnido"')).toEqual([]);
});

it('remplace puis retire la couverture sans laisser de fichier', async () => {
  const { catalog, files, count } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work() }, coverUri: 'a' });
  const before = (await catalog.getEdition(id))!.cover!;
  await catalog.updateEdition(id, edition(), { kind: 'replace', uri: 'b' });
  const after = (await catalog.getEdition(id))!.cover!;
  expect(after.id).not.toBe(before.id);
  expect([...files]).toEqual([after.relativePath]);
  await catalog.updateEdition(id, edition(), { kind: 'remove' });
  expect((await catalog.getEdition(id))!.cover).toBeNull();
  expect([files.size, await count('images')]).toEqual([0, 0]);
});

it('annonce les conséquences puis supprime tout ce qui dépend de la dernière édition', async () => {
  const { catalog, count, files } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work() }, coverUri: 'a' });
  expect(await catalog.deletionImpact(id)).toEqual({ copies: 1, deletesWork: true, blockers: { loans: 0, readings: 0, wishes: 0 } });
  await catalog.deleteEdition(id);
  for (const table of ['works', 'editions', 'copies', 'images', 'authors', 'publishers', 'search_documents']) {
    expect([table, await count(table)]).toEqual([table, 0]);
  }
  expect(files.size).toBe(0);
});

it('refuse de supprimer des données personnelles', async () => {
  const { catalog, db, count } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work() } });
  const { copies, workId } = (await catalog.getEdition(id))!;
  await db.run("INSERT INTO borrowers VALUES ('00000000-0000-4000-8000-0000000000aa', 'Alex', NULL, 1, 'x', 'x')");
  await db.run(
    `INSERT INTO loans VALUES ('00000000-0000-4000-8000-0000000000ab', ?, '00000000-0000-4000-8000-0000000000aa',
      '2026-01-01', NULL, '2026-01-02', NULL, 'x', 'x')`, [copies[0]!.id]);
  await expect(catalog.deleteCopy(copies[0]!.id)).rejects.toThrow('historique de prêts');
  await expect(catalog.deleteEdition(id)).rejects.toThrow('liés à cette édition');
  await db.run('DELETE FROM loans');
  await db.run(
    `INSERT INTO reading_records VALUES ('00000000-0000-4000-8000-0000000000ac', ?, NULL, 4, NULL, 'READ', NULL, 'x', 'x')`, [workId]);
  await expect(catalog.deleteEdition(id)).rejects.toThrow('liés à cette édition');
  expect(await count('copies')).toBe(1);
});

it('liste, trie et pagine la collection', async () => {
  const { catalog } = await setupCatalog();
  const add = (title: string, year: string | null, owned = true) =>
    catalog.create({ work: { input: work({ title }) }, edition: edition({ publicationDate: year }), copy: owned ? copy() : null, coverUri: null });
  await add('Zorro', '1990');
  await add('Âme', null);
  await add('blacksad', '2005');
  await add('Souhaité', '2020', false);
  const titles = async (ownership: 'OWNED' | 'ALL', sort: 'TITLE' | 'YEAR' | 'ADDED_AT', offset = 0, limit = 10) =>
    (await catalog.listCollection({ ownership, sort }, offset, limit)).map((item) => item.title);
  expect(await titles('OWNED', 'TITLE')).toEqual(['Âme', 'blacksad', 'Zorro']);
  expect(await titles('ALL', 'YEAR')).toEqual(['Souhaité', 'blacksad', 'Zorro', 'Âme']);
  expect(await titles('OWNED', 'ADDED_AT')).toEqual(['blacksad', 'Âme', 'Zorro']);
  expect(await titles('OWNED', 'TITLE', 1, 1)).toEqual(['blacksad']);
  expect([await catalog.countCollection('OWNED'), await catalog.countCollection('ALL')]).toEqual([3, 4]);
  expect((await catalog.listCollection({ ownership: 'OWNED', sort: 'TITLE' }, 0, 1))[0]!.authors).toBe('Juan Díaz Canales, Juanjo Guarnido');
});

it('signale un ISBN déjà connu et propose les noms existants', async () => {
  const { catalog } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work() }, edition: edition({ isbn: '9782205059250' }) });
  expect(await catalog.findByIsbn('2205059254')).toEqual([{ id, title: 'Âme rouge' }]);
  expect(await catalog.suggest('authors', 'guar')).toEqual(['Juanjo Guarnido']);
  expect(await catalog.suggest('publishers', 'darg')).toEqual(['Dargaud']);
});

it("reporte le nouveau titre de l'œuvre sur les éditions qui portaient l'ancien", async () => {
  const { catalog } = await setupCatalog();
  const id = await catalog.create({ ...base, work: { input: work({ title: 'Ame rouje' }) } });
  const { workId } = (await catalog.getEdition(id))!;
  const special = await catalog.create({ ...base, work: { id: workId }, edition: edition({ title: 'Red Soul' }) });
  await catalog.updateWork(workId, work({ title: 'Âme rouge' }));
  expect((await catalog.getEdition(id))!.edition.title).toBe('Âme rouge');
  expect((await catalog.getEdition(special))!.edition.title).toBe('Red Soul');
});

it("corrige l'orthographe d'un nom déjà lié, sans laisser une autre fiche l'altérer", async () => {
  const { catalog, count } = await setupCatalog();
  const herge = (name: string) => work({ authors: [{ name, role: 'AUTHOR' }] });
  const id = await catalog.create({ ...base, work: { input: herge('Herge') }, edition: edition({ publisher: 'Editions Moulinsart' }) });
  const { workId } = (await catalog.getEdition(id))!;
  await catalog.updateWork(workId, herge('Hergé'));
  await catalog.updateEdition(id, edition({ publisher: 'Éditions Moulinsart' }), { kind: 'keep' });
  const other = await catalog.create({ ...base, work: { input: work() } });
  const { workId: otherWork } = (await catalog.getEdition(other))!;
  await catalog.updateWork(otherWork, herge('HERGE'));
  await catalog.updateEdition(other, edition({ publisher: 'EDITIONS MOULINSART' }), { kind: 'keep' });
  for (const each of [id, other]) {
    const details = (await catalog.getEdition(each))!;
    expect([details.work.authors[0]!.name, details.edition.publisher]).toEqual(['Hergé', 'Éditions Moulinsart']);
  }
  expect([await count('authors'), await count('publishers')]).toEqual([1, 1]);
});
