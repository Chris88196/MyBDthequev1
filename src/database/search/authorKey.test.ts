import { book, MES_BD, setupCatalog } from '../../../test/catalog';

import { authorKey, fillAuthorKeys } from './authorKey';

it('classe au nom de famille', () => {
  const cases: [string, string][] = [
    ['René Goscinny', 'goscinny rene'], ['Hergé', 'herge'], ['Jean Van Hamme', 'van hamme jean'], ['Nicolas de Crécy', 'crecy nicolas de'],
    ['Jean de La Fontaine', 'la fontaine jean de'], ['Henry van de Velde', 'van de velde henry'], ['Juan Díaz Canales', 'canales juan diaz'],
    ['GOSCINNY René', 'goscinny rene'], ['J.M. Charlier', 'charlier j.m.'], ['JM Charlier', 'charlier jm'], ["Jean d'Ormesson", 'ormesson jean'],
    ['Morris (Maurice de Bevere)', 'morris'], ['Frank Miller Jr', 'miller frank jr'], ['CLAMP', 'clamp'], ['Le Tendre', 'tendre le'], ['', ''],
  ];
  for (const [name, key] of cases) expect([name, authorKey(name)]).toEqual([name, key]);
});

it('complète une base antérieure à la version 9', async () => {
  const { db, catalog } = await setupCatalog();
  await catalog.create(book({ title: 'A', authors: ['Jean Van Hamme', 'Abel'] }), null);
  await catalog.create(book({ title: 'B', authors: ['Zoé Abel'] }), null);
  await catalog.create(book({ title: 'C', authors: [] }), null);
  await db.run('UPDATE search_documents SET author_key = NULL');
  await fillAuthorKeys(db);
  expect(await db.all('SELECT author_key AS k FROM search_documents ORDER BY doc_id')).toEqual([{ k: 'van hamme jean' }, { k: 'abel zoe' }, { k: '' }]);
  const items = await catalog.list({ collectionId: MES_BD, search: '', sort: 'AUTHOR', reversed: false, collapsed: false }, 0, 9);
  expect(items.map(({ title }) => title)).toEqual(['B', 'A', 'C']);
  expect(await catalog.list({ collectionId: MES_BD, search: 'hamme', sort: 'TITLE', reversed: false, collapsed: false }, 0, 9)).toHaveLength(1);
});
