import { initializeDatabase } from '@/database/client';
import type { SqlDriver } from '@/database/driver';
import { createCatalogRepository } from '@/database/repositories/catalogRepository';
import { authorKey } from '@/database/search/authorKey';
import type { CollectionQuery } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

const PAGE = 60;
const REPEATS = 5;
const CHUNK = 1000;
const AT = '2026-01-01T00:00:00.000Z';

const FIRST = ['Âme', 'Forêt', 'Étoile', 'Ombre', 'Île', 'Château', 'Mémoire', 'Rivière', 'Légende', 'Nuit', 'Désert', 'Héritage', 'Voyage'];
const SECOND = ['rouge', 'perdue', 'des géants', 'du nord', 'oubliée', 'des corbeaux', 'sans fin', 'de verre', 'interdite', 'du dragon', 'noire'];
const NAMES = ['Durand', 'Lefèvre', 'Moreau', 'Garcia', 'Bernard', 'Rousseau', 'Müller', 'Petit', 'Nakamura', 'Canales', 'Guérin', 'Faure', 'Leroy'];
const pick = (words: string[], i: number) => words[i % words.length]!;
/** Identifiants factices, à la longueur exigée par la base. */
const id = (kind: number, i: number) => `${kind}${String(i).padStart(35, '0')}`;

/** Remplit une base vide avec des livres inventés : 8 par série, 2 000 auteurs, 200 éditeurs au plus. */
export async function fillCatalog(db: SqlDriver, books: number): Promise<void> {
  const insert = async (into: string, rows: (string | number)[][]) => {
    const columns = rows[0]!.map((_, i) => `value ->> ${i}`).join(', ');
    for (let i = 0; i < rows.length; i += CHUNK) {
      await db.run(`INSERT INTO ${into} SELECT ${columns} FROM json_each(?)`, [JSON.stringify(rows.slice(i, i + CHUNK))]);
    }
  };
  const list = <T>(length: number, make: (i: number) => T) => Array.from({ length }, (_, i) => make(i));
  const authors = Math.min(2000, books);
  const publishers = Math.min(200, books);
  const author = (i: number) => `${pick(FIRST, i * 7)} ${pick(NAMES, i)} ${i}`;
  const publisher = (i: number) => `Éditions ${pick(NAMES, i)} ${i}`;
  const series = (i: number) => `${pick(FIRST, i)} ${pick(SECOND, i * 3)} ${i}`;
  const title = (i: number) => `${pick(FIRST, i * 5)} ${pick(SECOND, i)} ${pick(NAMES, i * 3)}`;

  await db.exec('BEGIN');
  await insert('authors (id, display_name, created_at, updated_at)', list(authors, (i) => [id(1, i), author(i), AT, AT]));
  await insert('publishers (id, name, created_at, updated_at)', list(publishers, (i) => [id(2, i), publisher(i), AT, AT]));
  await insert('series (id, name, created_at, updated_at)', list(Math.ceil(books / 8), (i) => [id(3, i), series(i), AT, AT]));
  await insert('works (id, title, work_type, created_at, updated_at)', list(books, (i) => [id(4, i), title(i), 'BOOK', AT, AT]));
  await insert('work_authors (work_id, author_id, role)', list(books, (i) => [id(4, i), id(1, i % authors), 'AUTHOR']));
  await insert(
    'editions (id, work_id, title, isbn, isbn13, publisher_id, publication_date, created_at, updated_at)',
    list(books, (i) => [id(5, i), id(4, i), title(i), isbnOf(i), isbnOf(i), id(2, i % publishers), String(1960 + (i % 66)), AT, AT]),
  );
  await insert('copies (id, edition_id, created_at, updated_at)', list(books, (i) => [id(6, i), id(5, i), AT, AT]));
  await insert(
    'series_entries (id, series_id, volume_number, sort_order, title, publication_status, created_at, last_updated_at)',
    list(books, (i) => [id(7, i), id(3, Math.floor(i / 8)), (i % 8) + 1, (i % 8) + 1, title(i), 'PUBLISHED', AT, AT]),
  );
  await insert('edition_coverage (edition_id, series_entry_id)', list(books, (i) => [id(5, i), id(7, i)]));
  await insert(
    'search_documents (edition_id, titles, authors, series, publisher, isbn, author_key)',
    list(books, (i) => [
      id(5, i), normalizeText(title(i)), normalizeText(author(i % authors)),
      normalizeText(`${series(Math.floor(i / 8))} ${(i % 8) + 1}`), normalizeText(publisher(i % publishers)), isbnOf(i),
      authorKey(author(i % authors)),
    ]),
  );
  await db.exec('COMMIT');
}

export interface CatalogTiming {
  label: string;
  /** Durée la plus longue observée. */
  milliseconds: number;
}

/** Remplit la base fournie, qui doit être vide et jetable, puis chronomètre les vraies requêtes des écrans. */
export async function runCatalogBenchmark(db: SqlDriver, books: number, onProgress: (text: string) => void): Promise<CatalogTiming[]> {
  await initializeDatabase(db);
  onProgress('Création des œuvres');
  await fillCatalog(db, books);
  onProgress('Mesure');
  const repository = createCatalogRepository(db, () => '', () => AT);
  const { id: collectionId } = (await db.all<{ id: string }>('SELECT id FROM collections'))[0]!;
  /** Comme l'écran Œuvres : la liste et ses sections. */
  const page = (search: string, sort: CollectionQuery['sort'] = 'TITLE', offset = 0, collapsed = false) => async () => {
    const query = { collectionId, search, sort, reversed: false, collapsed };
    const [items, sections] = await Promise.all([repository.list(query, offset, PAGE), repository.sections(query)]);
    const total = sections.reduce((sum, { count }) => sum + count, 0);
    if (!items.length || total < items.length) throw new Error(`Résultat inattendu pour « ${search} ».`);
  };
  const slowest = async (label: string, tasks: (() => Promise<unknown>)[]): Promise<CatalogTiming> => {
    let milliseconds = 0;
    for (let i = 0; i < REPEATS; i++) {
      for (const task of tasks) {
        const start = performance.now();
        await task();
        milliseconds = Math.max(milliseconds, performance.now() - start);
      }
    }
    return { label, milliseconds: Math.round(milliseconds) };
  };
  return [
    await slowest('Recherche', ['f', 'foret', 'ame rouge', 'lefevre', 'editions', isbnOf(books - 1)].map((text) => page(text))),
    await slowest('Tri par série', [page('', 'SERIES'), page('', 'SERIES', 1200)]),
    await slowest('Séries réunies', [page('', 'TITLE', 0, true), page('', 'AUTHOR', 600, true)]),
    await slowest('Tris', (['TITLE', 'AUTHOR', 'YEAR', 'ADDED_AT'] as const).map((sort) => page('', sort))),
    await slowest('Suite de la liste après 1 200 œuvres', [page('', 'TITLE', 1200)]),
    await slowest('Séries', [() => repository.listSeries(collectionId)]),
  ];
}

const isbnOf = (i: number) => `978${String(i).padStart(10, '0')}`;
