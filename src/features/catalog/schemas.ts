import { z } from 'zod';

import { parseIsbn } from '@/services/isbn/isbn';
import type { BookInput } from '@/types/catalog';

const optionalText = z.string().trim().max(5000, 'Texte trop long.').transform((text) => text || null);

/** Champ texte facultatif, converti par `parse` ; null signifie « invalide ». */
const optional = <T>(parse: (text: string) => T | null, message: string) =>
  z.string().trim().transform((text, context): T | null => {
    if (!text) return null;
    const value = parse(text);
    if (value === null) context.addIssue({ code: 'custom', message });
    return value;
  });

export const bookSchema = z
  .object({
  collectionId: z.string().min(1, 'Choisissez une collection.'),
  title: z.string().trim().min(1, 'Le titre est obligatoire.').max(500, 'Titre trop long.'),
  series: optionalText,
  volume: optional((text) => (/^\d{1,4}$/.test(text) ? Number(text) : null), 'Tome attendu : un nombre, par exemple 3.'),
  authors: z.string().transform((text) => text.split(',').map((name) => name.trim()).filter(Boolean)),
  publisher: optionalText,
  year: optional((text) => (/^[12]\d{3}$/.test(text) ? Number(text) : null), 'Année attendue : 2006.'),
  isbn: optional(parseIsbn, 'ISBN incorrect : vérifiez les chiffres.'),
  summary: optionalText,
  })
  .refine((book) => book.volume === null || book.series !== null, {
    path: ['series'], message: 'Indiquez la série de ce tome.',
  });

export const collectionSchema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire.').max(60, 'Nom trop long.'),
});

export type BookFormValues = z.input<typeof bookSchema>;

export const emptyBook: BookFormValues = {
  collectionId: '', title: '', series: '', volume: '', authors: '', publisher: '', year: '', isbn: '', summary: '',
};

export const bookToForm = (book: BookInput): BookFormValues => ({
  collectionId: book.collectionId,
  title: book.title,
  series: book.series ?? '',
  volume: book.volume === null ? '' : String(book.volume),
  authors: book.authors.join(', '),
  publisher: book.publisher ?? '',
  year: book.year === null ? '' : String(book.year),
  isbn: book.isbn ?? '',
  summary: book.summary ?? '',
});
