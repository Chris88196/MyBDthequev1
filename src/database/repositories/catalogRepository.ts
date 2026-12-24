import { toIsbn13 } from '@/services/isbn/isbn';
import type { Book, BookInput, CollectionItem, CollectionQuery, ImageRef, KnownBook, SeriesSummary, UncoveredBook } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

import { first, type SqlDriver, type SqlValue } from '../driver';
import { toMatch } from '../search/searchQuery';
import type { Tx } from '../transaction';

/**
 * Un livre à l'écran correspond en base à une édition, son œuvre et un exemplaire : les séries
 * se rattachent à l'œuvre et les prêts à l'exemplaire. L'identifiant du livre est celui de l'édition.
 */
export interface CatalogRepository {
  insert(tx: Tx, input: BookInput, coverId: string | null): Promise<string>;
  update(tx: Tx, id: string, input: BookInput): Promise<void>;
  /** Livres sans couverture, par titre. */
  listWithoutCover(): Promise<UncoveredBook[]>;
  isWithoutCover(tx: Tx, id: string): Promise<boolean>;
  setCover(tx: Tx, id: string, coverId: string | null): Promise<void>;
  delete(tx: Tx, id: string): Promise<void>;
  /** Renvoie les vignettes des séries supprimées : leur ligne est effacée, pas leur fichier. */
  deleteUnusedNames(tx: Tx): Promise<ImageRef[]>;
  /** Prêts, lectures ou souhaits qui interdisent la suppression. */
  hasPersonalData(tx: Tx, id: string): Promise<boolean>;
  get(id: string): Promise<Book | null>;
  /** Dans toutes les collections. */
  findByIsbn(isbn: string): Promise<KnownBook[]>;
  list(query: CollectionQuery, offset: number, limit: number): Promise<CollectionItem[]>;
  count(query: Pick<CollectionQuery, 'collectionId' | 'search'>): Promise<number>;
  /**
   * Séries ayant au moins un livre, par ordre alphabétique. Les tomes sont ceux de la collection, ou de toutes
   * si elle est absente ; la vignette, le nombre d'albums et l'article sont communs.
   */
  listSeries(collectionId?: string): Promise<SeriesSummary[]>;
  /** Livres d'une série dans une collection, par numéro de tome puis hors-séries. */
  seriesBooks(seriesId: string, collectionId: string): Promise<CollectionItem[]>;
  /** Vignette actuelle ; échoue si la série n'existe plus. */
  seriesPicture(tx: Tx, seriesId: string): Promise<ImageRef | null>;
  setSeriesPicture(tx: Tx, seriesId: string, imageId: string): Promise<void>;
  /** Enregistre ce qui a été trouvé en ligne ; un nombre corrigé à la main est gardé. */
  setSeriesFacts(tx: Tx, seriesId: string, facts: { total: number | null; wikipediaUrl: string | null }): Promise<void>;
  /** Nombre d'albums corrigé à la main ; null l'oublie, et la prochaine mise à jour le cherchera. */
  setManualTotal(tx: Tx, seriesId: string, total: number | null): Promise<void>;
  setRating(tx: Tx, id: string, rating: number | null): Promise<void>;
  suggest(kind: 'authors' | 'publishers' | 'series', text: string): Promise<string[]>;
}

/** Le tri par série passe par `seriesPage`. */
const ORDER: Record<Exclude<CollectionQuery['sort'], 'SERIES'>, string> = {
  TITLE: 'd.titles, e.id',
  AUTHOR: "d.authors = '', d.authors, d.titles, e.id",
  YEAR: 'e.publication_year IS NULL, e.publication_year DESC, d.titles, e.id',
  ADDED_AT: 'e.created_at DESC, e.id',
};

/** Classe les hors-séries après les tomes numérotés. */
const UNNUMBERED = 100_000;

/** Un livre n'a qu'une série à l'écran. */
const ENTRY_OF_EDITION = `SELECT x.id FROM edition_coverage ec JOIN series_entries x ON x.id = ec.series_entry_id
  WHERE ec.edition_id = e.id ORDER BY x.sort_order, x.id LIMIT 1`;

export function createCatalogRepository(db: SqlDriver, newId: () => string, now: () => string): CatalogRepository {
  const table = { authors: 'display_name', publishers: 'name', series: 'name' } as const;

  /**
   * Réutilise un nom identique à la casse et aux accents près. S'il était déjà lié à la fiche
   * modifiée (`linked`), une orthographe différente est une correction : elle est enregistrée.
   */
  async function resolveName(tx: Tx, kind: keyof typeof table, name: string, linked: (string | null)[]): Promise<string> {
    const column = table[kind];
    const key = normalizeText(name);
    const rows = await tx.all<{ id: string; name: string }>(`SELECT id, ${column} AS name FROM ${kind}`);
    const known = rows.find((row) => normalizeText(row.name) === key);
    const at = now();
    if (known) {
      if (known.name !== name && linked.includes(known.id)) {
        await tx.run(`UPDATE ${kind} SET ${column} = ?, updated_at = ? WHERE id = ?`, [name, at, known.id]);
      }
      return known.id;
    }
    const id = newId();
    await tx.run(`INSERT INTO ${kind} (id, ${column}, created_at, updated_at) VALUES (?, ?, ?, ?)`, [id, name, at, at]);
    return id;
  }

  async function writeAuthors(tx: Tx, workId: string, authors: string[]) {
    const linked = (await tx.all<{ id: string }>('SELECT author_id AS id FROM work_authors WHERE work_id = ?', [workId]))
      .map((row) => row.id);
    await tx.run('DELETE FROM work_authors WHERE work_id = ?', [workId]);
    for (const [order, name] of authors.entries()) {
      await tx.run(
        `INSERT INTO work_authors (work_id, author_id, role, display_order) VALUES (?, ?, 'AUTHOR', ?)
         ON CONFLICT DO NOTHING`,
        [workId, await resolveName(tx, 'authors', name, linked), order],
      );
    }
  }

  /**
   * Le livre est rattaché à son tome par `edition_coverage` : deux exemplaires du même tome, ou deux
   * éditions, partagent ainsi le même numéro.
   */
  async function writeSeries(tx: Tx, id: string, book: BookInput) {
    const linked = (await tx.all<{ id: string }>(
      `SELECT se.series_id AS id FROM edition_coverage ec JOIN series_entries se ON se.id = ec.series_entry_id
       WHERE ec.edition_id = ?`, [id],
    )).map((row) => row.id);
    await tx.run('DELETE FROM edition_coverage WHERE edition_id = ?', [id]);
    if (!book.series) return;
    const seriesId = await resolveName(tx, 'series', book.series, linked);
    const known = book.volume === null ? null : await first<{ id: string }>(
      tx, 'SELECT id FROM series_entries WHERE series_id = ? AND volume_number = ? AND is_special_volume = 0', [seriesId, book.volume],
    );
    const entryId = known?.id ?? newId();
    if (!known) {
      const at = now();
      await tx.run(
        `INSERT INTO series_entries (id, series_id, volume_number, sort_order, title, publication_status, is_special_volume,
           created_at, last_updated_at) VALUES (?, ?, ?, ?, ?, 'PUBLISHED', ?, ?, ?)`,
        [entryId, seriesId, book.volume, book.volume ?? UNNUMBERED, book.title, book.volume === null ? 1 : 0, at, at],
      );
    }
    await tx.run('INSERT INTO edition_coverage (edition_id, series_entry_id) VALUES (?, ?)', [id, entryId]);
  }

  async function readItems(where: string, order: string, params: SqlValue[]): Promise<CollectionItem[]> {
    const rows = await db.all<Omit<CollectionItem, 'cover'> & { coverId: string | null; coverPath: string | null }>(
      `SELECT e.id, e.title, s.name AS series, se.volume_number AS volume, p.name AS publisher, e.publication_year AS year,
         e.rating, i.id AS coverId, i.relative_path AS coverPath,
         (SELECT group_concat(name, ', ') FROM (SELECT a.display_name AS name FROM work_authors wa
            JOIN authors a ON a.id = wa.author_id WHERE wa.work_id = e.work_id
            GROUP BY a.id ORDER BY min(wa.display_order))) AS authors
       FROM editions e JOIN search_documents d ON d.edition_id = e.id
       LEFT JOIN series_entries se ON se.id = (${ENTRY_OF_EDITION}) LEFT JOIN series s ON s.id = se.series_id
       LEFT JOIN publishers p ON p.id = e.publisher_id LEFT JOIN images i ON i.id = e.cover_image_id
       ${where} ORDER BY ${order}`,
      params,
    );
    return rows.map(({ coverId, coverPath, ...item }) => ({ ...item, cover: toImageRef(coverId, coverPath) }));
  }

  /**
   * Identifiants des livres par série puis par tome, les livres sans série à la fin. Les séries sont classées
   * ici : SQLite ne classe pas les lettres accentuées comme en français.
   */
  async function seriesPage(where: string, params: SqlValue[], offset: number, limit: number): Promise<string[]> {
    const series = (await db.all<{ id: string; name: string }>('SELECT id, name FROM series'))
      .map(({ id, name }) => ({ id, key: normalizeText(name) }))
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.id < b.id ? -1 : 1));
    const rows = await db.all<{ id: string }>(
      `WITH ranks AS MATERIALIZED (SELECT value AS id, key AS position FROM json_each(?))
       SELECT e.id FROM editions e JOIN search_documents d ON d.edition_id = e.id
       LEFT JOIN series_entries se ON se.id = (${ENTRY_OF_EDITION}) LEFT JOIN ranks r ON r.id = se.series_id
       ${where} ORDER BY r.position IS NULL, r.position, se.sort_order, d.titles, e.id LIMIT ? OFFSET ?`,
      [JSON.stringify(series.map(({ id }) => id)), ...params, limit, offset],
    );
    return rows.map(({ id }) => id);
  }

  const isbn13 = (isbn: string | null) => isbn && toIsbn13(isbn);

  function filter({ collectionId, search }: Pick<CollectionQuery, 'collectionId' | 'search'>): { where: string; params: SqlValue[] } {
    const where = 'WHERE e.collection_id = ?';
    if (!search.trim()) return { where, params: [collectionId] };
    const match = toMatch(search);
    if (!match) return { where: 'WHERE 0', params: [] }; // ponctuation seule : rien à trouver
    return {
      // Le « + » écarte l'index des collections : partir des quelques résultats est plus rapide.
      where: `WHERE +e.collection_id = ? AND d.doc_id IN (SELECT rowid FROM search_fts WHERE search_fts MATCH ?)`,
      params: [collectionId, match],
    };
  }

  return {
    async insert(tx, book, coverId) {
      const [workId, id] = [newId(), newId()];
      const at = now();
      await tx.run(
        "INSERT INTO works (id, title, work_type, description, created_at, updated_at) VALUES (?, ?, 'BOOK', ?, ?, ?)",
        [workId, book.title, book.summary, at, at],
      );
      await writeAuthors(tx, workId, book.authors);
      await tx.run(
        `INSERT INTO editions (id, work_id, title, isbn, isbn13, publisher_id, publication_date, cover_image_id,
           collection_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, workId, book.title, book.isbn, isbn13(book.isbn),
          book.publisher && (await resolveName(tx, 'publishers', book.publisher, [])),
          book.year === null ? null : String(book.year), coverId, book.collectionId, at, at,
        ],
      );
      await tx.run('INSERT INTO copies (id, edition_id, created_at, updated_at) VALUES (?, ?, ?, ?)', [newId(), id, at, at]);
      await writeSeries(tx, id, book);
      return id;
    },
    async update(tx, id, book) {
      const row = await first<{ workId: string; publisherId: string | null }>(
        tx, 'SELECT work_id AS workId, publisher_id AS publisherId FROM editions WHERE id = ?', [id],
      );
      if (!row) throw new Error("Cette œuvre n'existe plus.");
      const at = now();
      await tx.run('UPDATE works SET title = ?, description = ?, updated_at = ? WHERE id = ?', [
        book.title, book.summary, at, row.workId,
      ]);
      await writeAuthors(tx, row.workId, book.authors);
      // Une date plus précise déjà en base est gardée tant que l'année ne change pas.
      await tx.run(
        `UPDATE editions SET collection_id = ?, title = ?, isbn = ?, isbn13 = ?, publisher_id = ?,
           publication_date = CASE WHEN publication_year IS ? THEN publication_date ELSE ? END, updated_at = ?
         WHERE id = ?`,
        [
          book.collectionId, book.title, book.isbn, isbn13(book.isbn),
          book.publisher && (await resolveName(tx, 'publishers', book.publisher, [row.publisherId])),
          book.year, book.year === null ? null : String(book.year), at, id,
        ],
      );
      await writeSeries(tx, id, book);
    },
    listWithoutCover: () =>
      db.all(
        `SELECT e.id, e.title, e.isbn FROM editions e JOIN search_documents d ON d.edition_id = e.id
         WHERE e.cover_image_id IS NULL ORDER BY ${ORDER.TITLE}`,
      ),
    isWithoutCover: async (tx, id) =>
      (await first(tx, 'SELECT id FROM editions WHERE id = ? AND cover_image_id IS NULL', [id])) !== null,
    async setCover(tx, id, coverId) {
      await tx.run('UPDATE editions SET cover_image_id = ?, updated_at = ? WHERE id = ?', [coverId, now(), id]);
    },
    async delete(tx, id) {
      const row = await first<{ workId: string }>(tx, 'SELECT work_id AS workId FROM editions WHERE id = ?', [id]);
      if (!row) throw new Error("Cette œuvre n'existe plus.");
      await tx.run('DELETE FROM copies WHERE edition_id = ?', [id]);
      await tx.run('DELETE FROM editions WHERE id = ?', [id]);
      await tx.run('DELETE FROM works WHERE id = ? AND id NOT IN (SELECT work_id FROM editions)', [row.workId]);
    },
    async deleteUnusedNames(tx) {
      await tx.run(
        `DELETE FROM series_entries WHERE work_id IS NULL AND source_id IS NULL
           AND id NOT IN (SELECT series_entry_id FROM edition_coverage)`,
      );
      const unusedSeries = 'is_followed = 0 AND id NOT IN (SELECT series_id FROM series_entries)';
      const pictures = await tx.all<ImageRef>(
        `SELECT id, relative_path AS relativePath FROM images WHERE id IN (SELECT image_id FROM series WHERE ${unusedSeries})`,
      );
      await tx.run(`DELETE FROM series WHERE ${unusedSeries}`);
      for (const { id } of pictures) await tx.run('DELETE FROM images WHERE id = ?', [id]);
      await tx.run('DELETE FROM authors WHERE id NOT IN (SELECT author_id FROM work_authors)');
      await tx.run(
        `DELETE FROM publishers WHERE website IS NULL
           AND id NOT IN (SELECT publisher_id FROM editions WHERE publisher_id IS NOT NULL)`,
      );
      return pictures;
    },
    async hasPersonalData(tx, id) {
      const row = await first<{ found: number }>(
        tx,
        `SELECT EXISTS (SELECT 1 FROM loans l JOIN copies c ON c.id = l.copy_id WHERE c.edition_id = e.id)
             OR EXISTS (SELECT 1 FROM reading_records r WHERE r.edition_id = e.id OR r.work_id = e.work_id)
             OR EXISTS (SELECT 1 FROM wishlist w WHERE w.edition_id = e.id) AS found
         FROM editions e WHERE e.id = ?`,
        [id],
      );
      return row?.found === 1;
    },
    async get(id) {
      const row = await first<Omit<Book, 'authors' | 'cover'> & { workId: string; coverId: string | null; coverPath: string | null }>(
        db,
        `SELECT e.id, e.collection_id AS collectionId, k.name AS collection, e.work_id AS workId, e.title, s.name AS series, se.volume_number AS volume, p.name AS publisher,
           e.publication_year AS year, e.isbn, e.rating,
           w.description AS summary, i.id AS coverId, i.relative_path AS coverPath
         FROM editions e JOIN collections k ON k.id = e.collection_id JOIN works w ON w.id = e.work_id
         LEFT JOIN publishers p ON p.id = e.publisher_id
         LEFT JOIN series_entries se ON se.id = (${ENTRY_OF_EDITION}) LEFT JOIN series s ON s.id = se.series_id
         LEFT JOIN images i ON i.id = e.cover_image_id WHERE e.id = ?`,
        [id],
      );
      if (!row) return null;
      const { workId, coverId, coverPath, ...book } = row;
      const authors = await db.all<{ name: string }>(
        `SELECT a.display_name AS name FROM work_authors wa JOIN authors a ON a.id = wa.author_id
         WHERE wa.work_id = ? GROUP BY a.id ORDER BY min(wa.display_order)`,
        [workId],
      );
      return { ...book, authors: authors.map((author) => author.name), cover: toImageRef(coverId, coverPath) };
    },
    findByIsbn: (isbn) =>
      db.all(
        `SELECT e.id, e.title, e.collection_id AS collectionId, k.name AS collection
         FROM editions e JOIN collections k ON k.id = e.collection_id WHERE e.isbn13 = ? ORDER BY e.created_at`,
        [toIsbn13(isbn)],
      ),
    async list({ sort, ...query }, offset, limit) {
      const { where, params } = filter(query);
      if (sort === 'SERIES') {
        const ids = await seriesPage(where, params, offset, limit);
        const items = await readItems('WHERE e.id IN (SELECT value FROM json_each(?))', 'e.id', [JSON.stringify(ids)]);
        const byId = new Map(items.map((item) => [item.id, item]));
        return ids.flatMap((id) => byId.get(id) ?? []);
      }
      // La page est choisie d'abord : sinon SQLite prépare auteurs et séries de tous les livres avant de trier.
      const page = `SELECT e.id FROM editions e JOIN search_documents d ON d.edition_id = e.id ${where}
        ORDER BY ${ORDER[sort]} LIMIT ? OFFSET ?`;
      return readItems(`WHERE e.id IN (${page})`, ORDER[sort], [...params, limit, offset]);
    },
    seriesBooks: (seriesId, collectionId) =>
      readItems('WHERE se.series_id = ? AND e.collection_id = ?', 'se.sort_order, d.titles, e.id', [seriesId, collectionId]),
    async listSeries(collectionId) {
      // Le « + » écarte l'index des collections : SQLite relirait toute la collection pour chaque série.
      const inCollection = collectionId === undefined ? '' : 'AND +e.collection_id = ?';
      const rows = await db.all<{
        id: string; name: string; books: number; volumes: string | null; total: number | null;
        totalIsManual: number; wikipediaUrl: string | null;
        pictureId: string | null; picturePath: string | null; coverId: string | null; coverPath: string | null;
      }>(
        `SELECT s.*, p.relative_path AS picturePath, c.id AS coverId, c.relative_path AS coverPath
         FROM (SELECT s.id, s.name, s.total_volumes AS total, s.total_is_manual AS totalIsManual,
             s.wikipedia_url AS wikipediaUrl, s.image_id AS pictureId, count(*) AS books,
             group_concat(CAST(se.volume_number AS INTEGER)) AS volumes
           FROM series s JOIN series_entries se ON se.series_id = s.id JOIN edition_coverage ec ON ec.series_entry_id = se.id
             JOIN editions e ON e.id = ec.edition_id ${inCollection}
           GROUP BY s.id) s
         LEFT JOIN images p ON p.id = s.pictureId
         LEFT JOIN images c ON c.id = (SELECT e.cover_image_id FROM series_entries se
           JOIN edition_coverage ec ON ec.series_entry_id = se.id JOIN editions e ON e.id = ec.edition_id
           WHERE se.series_id = s.id AND e.cover_image_id IS NOT NULL ${inCollection} ORDER BY se.sort_order, e.id LIMIT 1)`,
        collectionId === undefined ? [] : [collectionId, collectionId],
      );
      // SQLite ne classe pas les lettres accentuées comme en français.
      return rows
        .map(({ volumes, pictureId, picturePath, coverId, coverPath, ...series }) => {
          const picture = toImageRef(pictureId, picturePath);
          return {
            series: {
              ...series,
              totalIsManual: series.totalIsManual === 1,
              volumes: [...new Set((volumes?.split(',') ?? []).map(Number))].sort((a, b) => a - b),
              picture,
              cover: picture ?? toImageRef(coverId, coverPath),
            },
            key: normalizeText(series.name),
          };
        })
        .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
        .map(({ series }) => series);
    },
    async seriesPicture(tx, seriesId) {
      const row = await first<{ id: string | null; path: string | null }>(
        tx, 'SELECT i.id, i.relative_path AS path FROM series s LEFT JOIN images i ON i.id = s.image_id WHERE s.id = ?', [seriesId],
      );
      if (!row) throw new Error("Cette série n'existe plus.");
      return toImageRef(row.id, row.path);
    },
    async setSeriesPicture(tx, seriesId, imageId) {
      await tx.run('UPDATE series SET image_id = ?, updated_at = ? WHERE id = ?', [imageId, now(), seriesId]);
    },
    async setSeriesFacts(tx, seriesId, { total, wikipediaUrl }) {
      const at = now();
      await tx.run(
        `UPDATE series SET total_volumes = CASE WHEN total_is_manual THEN total_volumes ELSE COALESCE(?, total_volumes) END,
           wikipedia_url = COALESCE(?, wikipedia_url), last_checked_at = ?, updated_at = ? WHERE id = ?`,
        [total, wikipediaUrl, at, at, seriesId],
      );
    },
    async setManualTotal(tx, seriesId, total) {
      await tx.run('UPDATE series SET total_volumes = ?, total_is_manual = ?, updated_at = ? WHERE id = ?', [
        total, total === null ? 0 : 1, now(), seriesId,
      ]);
    },
    async setRating(tx, id, rating) {
      await tx.run('UPDATE editions SET rating = ?, updated_at = ? WHERE id = ?', [rating, now(), id]);
    },
    async count(query) {
      const { where, params } = filter(query);
      return (await first<{ n: number }>(
        db, `SELECT count(*) AS n FROM editions e JOIN search_documents d ON d.edition_id = e.id ${where}`, params,
      ))!.n;
    },
    async suggest(kind, text) {
      const key = normalizeText(text);
      if (key.length < 2) return [];
      const column = table[kind];
      const rows = await db.all<{ name: string }>(`SELECT ${column} AS name FROM ${kind} ORDER BY ${column} COLLATE NOCASE`);
      return rows
        .map((row) => row.name)
        .filter((name) => {
          const candidate = normalizeText(name);
          return candidate !== key && (candidate.startsWith(key) || candidate.includes(` ${key}`));
        })
        .slice(0, 5);
    },
  };
}

const toImageRef = (id: string | null, relativePath: string | null): ImageRef | null =>
  id && relativePath ? { id, relativePath } : null;
