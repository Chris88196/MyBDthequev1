import { z } from 'zod';

import { parseIsbn } from '@/services/isbn/isbn';
import {
  AUTHOR_ROLES, CONDITIONS, EDITION_TYPES, WORK_TYPES, type CopyInput, type EditionInput, type WorkInput,
} from '@/types/catalog';
import { formatFrenchDate, parseFrenchDate } from '@/utils/dates';

const optionalText = z.string().trim().max(5000, 'Texte trop long.').transform((text) => text || null);

/** Champ texte facultatif, converti par `parse` ; null signifie « invalide ». */
const optional = <T>(parse: (text: string) => T | null, message: string) =>
  z.string().trim().transform((text, context): T | null => {
    if (!text) return null;
    const value = parse(text);
    if (value === null) context.addIssue({ code: 'custom', message });
    return value;
  });

export const workSchema = z.object({
  title: z.string().trim().min(1, 'Le titre est obligatoire.').max(500, 'Titre trop long.'),
  originalTitle: optionalText,
  workType: z.enum(WORK_TYPES),
  description: optionalText,
  genre: optionalText,
  language: optionalText,
  // Une ligne laissée vide est simplement ignorée.
  authors: z
    .array(z.object({ name: z.string().trim(), role: z.enum(AUTHOR_ROLES) }))
    .transform((authors) => authors.filter((author) => author.name)),
});

export const editionSchema = z.object({
  title: optionalText,
  isbn: optional(parseIsbn, 'ISBN incorrect : vérifiez les chiffres.'),
  publisher: optionalText,
  publicationDate: optional(parseFrenchDate, 'Date attendue : 2006, 11/2006 ou 03/11/2006.'),
  editionType: z.enum(EDITION_TYPES),
  pageCount: optional((text) => (/^[1-9]\d{0,4}$/.test(text) ? Number(text) : null), 'Nombre de pages incorrect.'),
  format: optionalText,
  language: optionalText,
});

export const copySchema = z.object({
  acquisitionDate: optional((text) => {
    const date = parseFrenchDate(text);
    return date?.length === 10 ? date : null;
  }, 'Date attendue : 03/11/2006.'),
  purchasePriceCents: optional((text) => {
    const match = /^(\d{1,7})(?:[.,](\d{1,2}))?\s*€?$/.exec(text);
    return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
  }, 'Prix attendu : 12,50.'),
  condition: z.enum(CONDITIONS).nullable(),
  location: optionalText,
  comment: optionalText,
});

export type WorkForm = z.input<typeof workSchema>;
export type EditionForm = z.input<typeof editionSchema>;
export type CopyForm = z.input<typeof copySchema>;

export const emptyWork: WorkForm = {
  title: '', originalTitle: '', workType: 'BD', description: '', genre: '', language: '',
  authors: [{ name: '', role: 'WRITER' }, { name: '', role: 'ARTIST' }],
};
export const emptyEdition: EditionForm = {
  title: '', isbn: '', publisher: '', publicationDate: '', editionType: 'ORIGINAL', pageCount: '', format: '', language: '',
};
export const emptyCopy: CopyForm = {
  acquisitionDate: '', purchasePriceCents: '', condition: null, location: '', comment: '',
};

export const formatPrice = (cents: number | null) => (cents === null ? '' : (cents / 100).toFixed(2).replace('.', ','));

export const workToForm = (w: WorkInput): WorkForm => ({
  title: w.title, originalTitle: w.originalTitle ?? '', workType: w.workType, description: w.description ?? '',
  genre: w.genre ?? '', language: w.language ?? '', authors: w.authors.map((author) => ({ ...author })),
});
export const editionToForm = (e: EditionInput): EditionForm => ({
  title: e.title ?? '', isbn: e.isbn ?? '', publisher: e.publisher ?? '',
  publicationDate: formatFrenchDate(e.publicationDate), editionType: e.editionType,
  pageCount: e.pageCount === null ? '' : String(e.pageCount), format: e.format ?? '', language: e.language ?? '',
});
export const copyToForm = (c: CopyInput): CopyForm => ({
  acquisitionDate: formatFrenchDate(c.acquisitionDate), purchasePriceCents: formatPrice(c.purchasePriceCents),
  condition: c.condition, location: c.location ?? '', comment: c.comment ?? '',
});
