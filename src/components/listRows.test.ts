import { alignStart, indexEntries, startOf, toRows } from './listRows';

const sections = [{ label: '#', count: 3 }, { label: 'A', count: 130 }, { label: 'C', count: 2 }];
const items = Array.from({ length: 135 }, (_, i) => i);
const brief = (from: number, to: number, columns: number) =>
  toRows(sections, items.slice(from, to), from, columns).map((row) => (row.kind === 'header' ? row.label : row.items.join()));

it('découpe en titres et en lignes entières, d’où que l’on parte', () => {
  expect(brief(0, 8, 2)).toEqual(['#', '0,1', '2', 'A', '3,4', '5,6', '7']);
  expect(brief(123, 135, 4)).toEqual(['123,124,125,126', '127,128,129,130', '131,132', 'C', '133,134']);
  // Les mêmes lignes gardent la même clé quand le début est lu ensuite.
  const keys = (from: number) => toRows(sections, items.slice(from), from, 4).map(({ key }) => key);
  expect(keys(0).slice(-keys(123).length)).toEqual(keys(123));
  expect(toRows([{ label: '', count: 2 }], ['a', 'b'], 0, 1).map(({ kind }) => kind)).toEqual(['items', 'items']);
});

it('situe une section et une page', () => {
  expect([startOf(sections, 'A'), startOf(sections, 'C'), startOf(sections, 'B')]).toEqual([3, 133, null]);
  expect([0, 2, 3, 62, 63, 130, 134, 999].map((position) => alignStart(sections, position))).toEqual([0, 0, 3, 3, 63, 123, 133, 0]);
});

it('montre toutes les lettres, les absentes sans cible, dans l’ordre de la liste', () => {
  const entries = indexEntries(sections);
  expect(entries).toHaveLength(27);
  expect(entries.slice(0, 3)).toEqual([{ label: '#', target: '#' }, { label: 'A', target: 'A' }, { label: 'B', target: null }]);
  expect(indexEntries([...sections].reverse())[0]!.label).toBe('Z');
  expect(indexEntries([{ label: '', count: 4 }])).toEqual([]);
  expect(indexEntries([{ label: 'Sans auteur', count: 4 }])).toEqual([]);
});

it('montre les années, ou les décennies s’il y en a trop', () => {
  const years = (from: number, count: number) => Array.from({ length: count }, (_, i) => ({ label: String(from - i), count: 1 }));
  expect(indexEntries([...years(2006, 3), { label: 'Sans année', count: 1 }]).map(({ label }) => label)).toEqual(['2006', '2005', '2004']);
  expect(indexEntries(years(2006, 30))).toEqual([
    { label: '2000', target: '2006' }, { label: '1990', target: '1999' }, { label: '1980', target: '1989' }, { label: '1970', target: '1979' },
  ]);
});

it('met les notes dans la barre, de la meilleure à la moins bonne', () => {
  expect(indexEntries([{ label: '5 ★', count: 1 }, { label: '0 ★', count: 2 }, { label: 'Sans note', count: 3 }])).toEqual([
    { label: '5 ★', target: '5 ★' }, { label: '0 ★', target: '0 ★' },
  ]);
});
