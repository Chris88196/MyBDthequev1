import { parseIsbn, toIsbn10, toIsbn13 } from '@/services/isbn/isbn';

import { bookSchema, bookToForm, emptyBook as blank } from './schemas';
import { missingVolumes, seriesProgress } from './series';

it('reconnaît les ISBN et contrôle leur clé', () => {
  expect(parseIsbn('978-2-205-05925-0')).toBe('9782205059250');
  expect(parseIsbn('2-205-05925-4')).toBe('2205059254');
  expect(parseIsbn('0-8044-2957-x')).toBe('080442957X');
  expect(parseIsbn('9782205059251')).toBeNull();
  expect(parseIsbn('3017620422003')).toBeNull();
  expect(toIsbn13('2205059254')).toBe('9782205059250');
  expect(toIsbn10('9782205059250')).toBe('2205059254');
  expect(toIsbn10('9791032305690')).toBeNull();
});

const emptyBook = { ...blank, collectionId: 'c' };

it('valide et convertit le formulaire', () => {
  expect(bookSchema.safeParse(emptyBook).success).toBe(false);
  expect(bookSchema.parse({ ...emptyBook, title: ' Astérix ' })).toEqual({
    collectionId: 'c', title: 'Astérix', series: null, volume: null, authors: [], publisher: null, year: null, isbn: null, summary: null,
  });
  expect(bookSchema.safeParse({ ...blank, title: 'A' }).success).toBe(false); // collection obligatoire
  const parsed = bookSchema.parse({ ...emptyBook, title: 'A', series: 'Astérix', volume: '1', authors: 'Goscinny , Uderzo,', year: '1961' });
  expect(parsed).toMatchObject({ authors: ['Goscinny', 'Uderzo'], year: 1961 });
  expect(bookSchema.parse(bookToForm(parsed))).toEqual(parsed);
  for (const wrong of [{ year: '61' }, { year: '3000' }, { isbn: '123' }, { volume: '3' }, { series: 'S', volume: 'HS' }]) {
    expect(bookSchema.safeParse({ ...emptyBook, title: 'A', ...wrong }).success).toBe(false);
  }
});

it('résume les tomes manquants', () => {
  expect(missingVolumes([])).toBe('');
  expect(missingVolumes([0, 1, 2])).toBe('');
  expect(missingVolumes([9, 1, 3, 3, 6])).toBe('2, 4, 5, 7, 8');
  expect(missingVolumes([5, 7])).toBe('1 à 4, 6');
  expect(missingVolumes([1, 3], 7)).toBe('2, 4 à 7');
  expect(missingVolumes([1, 2], 2)).toBe('');
  expect(missingVolumes([1, 2, 3], 2)).toBe('');
});

it('calcule la part des albums possédés', () => {
  expect(seriesProgress({ volumes: [1, 3], total: null })).toBeNull();
  expect(seriesProgress({ volumes: [0, 1, 3], total: 7 })).toEqual({ owned: 2, total: 7, percent: 28 });
  expect(seriesProgress({ volumes: [1], total: 115 })).toMatchObject({ percent: 1 });
  expect(seriesProgress({ volumes: [], total: 7 })).toEqual({ owned: 0, total: 7, percent: 0 });
  expect(seriesProgress({ volumes: [1, 2, 3], total: 2 })).toEqual({ owned: 3, total: 3, percent: 100 });
});
