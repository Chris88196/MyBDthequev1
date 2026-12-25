import { dropIndex, moveItem } from './reorder';

it('déplace un élément', () => {
  expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
});

it('dépasse un voisin à mi-hauteur, sans sortir de la liste', () => {
  const heights = [60, 60, 100, 60];
  expect([0, 29, 31, 89, 111, 500].map((shift) => dropIndex(heights, 0, shift))).toEqual([0, 0, 1, 1, 2, 3]);
  expect([-20, -51, -131, -999].map((shift) => dropIndex(heights, 3, shift))).toEqual([3, 2, 1, 0]);
});
