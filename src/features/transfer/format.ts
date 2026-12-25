import { bookSchema } from '@/features/catalog/schemas';
import type { StoredWork } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

import { parseDelimited, writeDelimited } from './delimited';

export type TransferFormat = 'csv' | 'txt' | 'json';

export const FORMATS: Record<TransferFormat, { label: string; mimeType: string }> = {
  csv: { label: 'CSV (Excel)', mimeType: 'text/csv' },
  txt: { label: 'Fichier plat', mimeType: 'text/plain' },
  json: { label: 'JSON', mimeType: 'application/json' },
};

const COLUMNS: { key: keyof StoredWork; name: string }[] = [
  { key: 'title', name: 'Titre' },
  { key: 'series', name: 'Série' },
  { key: 'volume', name: 'Tome' },
  { key: 'authors', name: 'Auteurs' },
  { key: 'publisher', name: 'Éditeur' },
  { key: 'year', name: 'Année' },
  { key: 'isbn', name: 'ISBN' },
  { key: 'rating', name: 'Note' },
  { key: 'summary', name: 'Résumé' },
];

const JSON_VERSION = 1;
/** Sans cette marque, Excel lit mal les accents. */
const BOM = '\uFEFF';

const toText = (value: unknown) => (Array.isArray(value) ? value.join(', ') : value === null || value === undefined ? '' : String(value));

export function writeWorks(format: TransferFormat, collection: string, works: StoredWork[]): string {
  if (format === 'json') {
    return JSON.stringify({ application: 'bulleo', version: JSON_VERSION, collection, works }, null, 2);
  }
  const rows = works.map((work) => COLUMNS.map(({ key }) => toText(work[key])));
  return BOM + writeDelimited([COLUMNS.map(({ name }) => name), ...rows], format === 'csv' ? ';' : '\t');
}

export interface ReadResult {
  works: StoredWork[];
  /** Une phrase par œuvre illisible. */
  errors: string[];
  /** Œuvres gardées sans leur ISBN, qu'un tableur a arrondi. */
  damagedIsbns: number;
}

type RawWork = Record<keyof StoredWork, string>;

/** Lit un fichier exporté par Bulleo ; le format est reconnu au contenu, car Android ne garde pas toujours l'extension. */
export function readWorks(text: string): ReadResult {
  const content = text.replace(/^\uFEFF/, '');
  const { place, items } = /^\s*[{[]/.test(content) ? readJson(content) : readTable(content);
  const result: ReadResult = { works: [], errors: [], damagedIsbns: 0 };
  for (const { number, raw } of items) {
    // « 9,78221E+12 » : les derniers chiffres sont perdus.
    const damaged = /^\d([.,]\d+)?E\+?\d+$/i.test(raw.isbn.trim());
    const parsed = bookSchema.safeParse({ ...raw, isbn: damaged ? '' : raw.isbn, collectionId: 'import' });
    const rating = raw.rating.trim();
    const problems = parsed.success ? [] : parsed.error.issues.map(({ message }) => message);
    if (!/^[0-5]?$/.test(rating)) problems.push('Note attendue : un nombre de 0 à 5.');
    if (!parsed.success || problems.length) {
      const title = raw.title.trim().slice(0, 60);
      result.errors.push(`${place} ${number}${title ? ` (${title})` : ''} : ${problems.join(' ')}`);
      continue;
    }
    const { collectionId: _, ...book } = parsed.data;
    result.works.push({ ...book, rating: rating ? Number(rating) : null });
    if (damaged) result.damagedIsbns++;
  }
  return result;
}

interface Items {
  place: 'Ligne' | 'Œuvre';
  items: { number: number; raw: RawWork }[];
}

const toRaw = (read: (key: keyof StoredWork, name: string) => unknown) =>
  Object.fromEntries(COLUMNS.map(({ key, name }) => [key, toText(read(key, name))])) as RawWork;

const UNKNOWN_FILE = 'Ce fichier n’est pas un export de Bulleo.';

function readJson(content: string): Items {
  let data: { application?: unknown; version?: unknown; works?: unknown };
  try {
    data = JSON.parse(content);
  } catch {
    throw new Error('Fichier JSON illisible : il est incomplet ou abîmé.');
  }
  if (data.application !== 'bulleo' || !Array.isArray(data.works)) throw new Error(UNKNOWN_FILE);
  if (data.version !== JSON_VERSION) throw new Error('Ce fichier vient d’une autre version de Bulleo. Mettez l’application à jour.');
  return {
    place: 'Œuvre',
    items: data.works.map((work: Partial<StoredWork> | null, index) => ({ number: index + 1, raw: toRaw((key) => work?.[key]) })),
  };
}

function readTable(content: string): Items {
  const [header = [], ...rows] = parseDelimited(content);
  const names = header.map(normalizeText);
  const positions = new Map(COLUMNS.map(({ key, name }) => [key, names.indexOf(normalizeText(name))]));
  if (COLUMNS.some(({ key }) => positions.get(key) === -1)) {
    throw new Error(`${UNKNOWN_FILE} Première ligne attendue : ${COLUMNS.map(({ name }) => name).join(', ')}.`);
  }
  return {
    place: 'Ligne',
    // La première ligne est celle des titres de colonnes.
    items: rows
      .map((row, index) => ({ number: index + 2, raw: toRaw((key) => row[positions.get(key)!]) }))
      .filter(({ raw }) => Object.values(raw).some((value) => value.trim())),
  };
}
