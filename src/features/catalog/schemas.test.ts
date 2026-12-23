import { parseIsbn, toIsbn10, toIsbn13 } from '@/services/isbn/isbn';
import { formatFrenchDate, parseFrenchDate } from '@/utils/dates';

import { copySchema, copyToForm, editionSchema, emptyCopy, emptyEdition, emptyWork, workSchema } from './schemas';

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

it.each([
  ['2006', '2006'], ['11/2006', '2006-11'], ['3/11/2006', '2006-11-03'], ['29/02/2024', '2024-02-29'],
  ['31/02/2006', null], ['29/02/2023', null], ['13/2006', null], ['00/01/2006', null], ['bientôt', null],
])('lit la date %s', (text, expected) => {
  expect(parseFrenchDate(text)).toBe(expected);
});

it('réaffiche les dates à la française', () => {
  expect([formatFrenchDate('2006'), formatFrenchDate('2006-11'), formatFrenchDate('2006-11-03')]).toEqual(['2006', '11/2006', '03/11/2006']);
});

it('valide les formulaires', () => {
  expect(workSchema.safeParse(emptyWork).success).toBe(false);
  expect(workSchema.parse({ ...emptyWork, title: ' Astérix ' })).toMatchObject({ title: 'Astérix', genre: null, authors: [] });
  expect(editionSchema.parse(emptyEdition)).toMatchObject({ isbn: null, pageCount: null });
  expect(editionSchema.safeParse({ ...emptyEdition, isbn: '123' }).success).toBe(false);
  const parsed = copySchema.parse({ ...emptyCopy, purchasePriceCents: '12,5', acquisitionDate: '3/11/2006' });
  expect(parsed).toMatchObject({ purchasePriceCents: 1250, acquisitionDate: '2006-11-03' });
  expect(copySchema.parse(copyToForm(parsed))).toEqual(parsed);
  expect(copySchema.safeParse({ ...emptyCopy, acquisitionDate: '2006' }).success).toBe(false);
});
