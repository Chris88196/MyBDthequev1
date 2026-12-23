import { parseIsbn, toIsbn10, toIsbn13 } from '@/services/isbn/isbn';

import { bookSchema, bookToForm, emptyBook } from './schemas';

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

it('valide et convertit le formulaire', () => {
  expect(bookSchema.safeParse(emptyBook).success).toBe(false);
  expect(bookSchema.parse({ ...emptyBook, title: ' Astérix ' })).toEqual({
    title: 'Astérix', authors: [], publisher: null, year: null, isbn: null, summary: null,
  });
  const parsed = bookSchema.parse({ ...emptyBook, title: 'A', authors: 'Goscinny , Uderzo,', year: '1961' });
  expect(parsed).toMatchObject({ authors: ['Goscinny', 'Uderzo'], year: 1961 });
  expect(bookSchema.parse(bookToForm(parsed))).toEqual(parsed);
  for (const wrong of [{ year: '61' }, { year: '3000' }, { isbn: '123' }]) {
    expect(bookSchema.safeParse({ ...emptyBook, title: 'A', ...wrong }).success).toBe(false);
  }
});
