import { XMLParser } from 'fast-xml-parser';

import { parseIsbn, toIsbn13 } from '@/services/isbn/isbn';

import type { Candidate, FoundBook } from './types';

interface Field {
  tag: string;
  values: (code: string) => string[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  removeNSPrefix: true,
  parseTagValue: false,
  isArray: (name) => ['record', 'datafield', 'subfield'].includes(name),
});

/** Codes de fonction UNIMARC : auteur, scénariste ; puis artiste, illustrateur. */
const WRITERS = ['070', '690'];
const ARTISTS = ['040', '440'];

export const bnfUrl = (isbn: string) =>
  'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange&maximumRecords=5' +
  `&query=${encodeURIComponent(`bib.fuzzyISBN adj "${isbn}"`)}`;

/** Livres dont le titre ou la série contient ces mots. Au-delà de 100 notices, la BnF met plus de 30 secondes. */
export const bnfSeriesUrl = (name: string) =>
  'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange&maximumRecords=100' +
  `&query=${encodeURIComponent(`bib.title all "${name.replace(/["\\]/g, ' ')}" and bib.doctype any "a"`)}`;

/** Tomes numérotés d'une réponse de la BnF, toutes séries confondues. */
export const parseBnfVolumes = (xml: string) =>
  readRecords(xml).flatMap((record) => {
    const book = toBook(record);
    if (!book?.series || book.volume === null) return [];
    const isbn = readFields(record).find((field) => field.tag === '010')?.values('a')[0];
    return [{ series: book.series, volume: book.volume, isbn: isbn ? parseIsbn(isbn) : null, coverUrls: book.coverUrls }];
  });

/** Livres dont chaque mot est dans le titre ou chez l'auteur. `words` : lettres et chiffres seulement. */
export const bnfSearchUrl = (words: string[], frenchOnly: boolean) =>
  'https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcXchange&maximumRecords=50' +
  `&query=${encodeURIComponent([
    ...words.map((word) => `(bib.title all "${word}" or bib.author all "${word}")`),
    'bib.doctype any "a"',
    ...(frenchOnly ? ['bib.language any "fre"'] : []),
  ].join(' and '))}`;

/** Notices ayant un ISBN valable. */
export const parseBnfSearch = (xml: string): Candidate[] =>
  readRecords(xml).flatMap((record) => {
    const book = toBook(record);
    const fields = readFields(record);
    const values = (tags: string[], codes: string[]) =>
      fields.filter(({ tag }) => tags.includes(tag)).flatMap((field) => codes.flatMap(field.values));
    const isbn = values(['010'], ['a']).map(parseIsbn).find((value) => value !== null);
    if (!book || !isbn) return [];
    const { summary: _, ...rest } = book;
    const people = values(['700', '701', '702'], ['b', 'a']);
    return [{
      ...rest,
      // Sans rôle reconnu, l'auteur principal vaut mieux que rien.
      authors: rest.authors.length ? rest.authors : [values(['700'], ['b', 'a']).join(' ')].filter(Boolean),
      isbn: toIsbn13(isbn),
      searchable: [...values(['200'], ['a', 'e', 'h', 'i']), ...values(['225', '461'], ['a', 't', 'v']), ...people].join(' '),
    }];
  });

/** Lit la réponse de la BnF et garde la notice la plus complète. */
export function parseBnf(xml: string): FoundBook | null {
  const books = readRecords(xml)
    .map(toBook)
    .filter((book): book is FoundBook => book !== null);
  const filled = (book: FoundBook) => Object.values(book).filter((value) => value !== null && String(value) !== '').length;
  return books.sort((a, b) => filled(b) - filled(a) || (b.year ?? 0) - (a.year ?? 0))[0] ?? null;
}

const readRecords = (xml: string): any[] =>
  (parser.parse(xml)?.searchRetrieveResponse?.records?.record ?? [])
    .map((record: any) => record?.recordData?.record?.[0])
    .filter(Boolean);

const readFields = (record: any): Field[] =>
  (record.datafield ?? []).map((field: any) => ({
    tag: field['@tag'],
    values: (code: string) =>
      (field.subfield ?? [])
        .filter((sub: any) => sub['@code'] === code)
        .map((sub: any) => clean(typeof sub === 'string' ? sub : sub['#text'] ?? ''))
        .filter(Boolean),
  }));

function toBook(record: any): FoundBook | null {
  const fields = readFields(record);
  const all = (...tags: string[]) => fields.filter((field) => tags.includes(field.tag));
  const value = (field: Field | undefined, code: string) => field?.values(code)[0] ?? null;

  const heading = all('200')[0];
  const mainTitle = value(heading, 'a');
  if (!mainTitle) return null;
  const partTitle = value(heading, 'i');
  const partNumber = value(heading, 'h');
  // Zone 461 : l'ensemble dont ce livre est un tome. Les collections d'éditeur (225, 410) n'en sont pas.
  const set = all('461')[0];
  const series = value(set, 't') ?? (partNumber ? mainTitle : null);

  const people = all('700', '701', '702');
  const roles = series ? [...WRITERS, ...ARTISTS] : WRITERS;
  const authors = people
    .filter((person) => person.values('4').some((role) => roles.includes(role)))
    .map((person) => [value(person, 'b'), value(person, 'a')].filter(Boolean).join(' '));

  const publication = all('210', '214').find((field) => field.values('c').some((name) => !isPrinter(name)));
  return {
    title: partTitle ?? mainTitle,
    series: series && series.replace(/\s*\.$/, ''),
    volume: series ? toVolume(value(set, 'v') ?? partNumber) : null,
    authors: [...new Set(authors)],
    publisher: publication?.values('c').find((name) => !isPrinter(name)) ?? null,
    year: toYear(all('210', '214').flatMap((field) => field.values('d')).join(' ')),
    summary: value(all('330')[0], 'a'),
    coverUrls: record['@id']
      ? [`https://catalogue.bnf.fr/couverture?appName=NE&idArk=${encodeURIComponent(record['@id'])}&couverture=1`]
      : [],
  };
}

const isPrinter = (name: string) => /^impr/i.test(name);
/** Décode les caractères numériques et retire les marques de tri que la BnF place autour des articles. */
export const clean = (text: string) =>
  text
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex: string, code: string) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/[\u0080-\u009f]/g, '')
    .replace(/\s+/g, ' ').trim().normalize('NFC');

export const toYear = (text: string) => {
  const year = /(?:^|\D)([12]\d{3})(?!\d)/.exec(text)?.[1];
  return year ? Number(year) : null;
};

/** « 3 » ou « tome 3 » ; un intervalle ou un hors-série reste sans numéro. */
export const toVolume = (text: string | null) => {
  const number = /^\D*(\d{1,4})$/.exec(text?.trim() ?? '')?.[1];
  return number && !/hors|h\.?\s?s/i.test(text!) ? Number(number) : null;
};
