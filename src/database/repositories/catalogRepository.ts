import { toIsbn13 } from '@/services/isbn/isbn';
import type { Book, BookInput, CollectionItem, CollectionQuery, ImageRef, KnownBook, ListSection, SeriesSummary, StoredWork } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

import { first, type SqlDriver, type SqlValue } from '../driver';
import { letterOf, orderSections, OTHERS, UNTITLED } from '@/utils/sections';
import { toMatch } from '../search/searchQuery';
import type { Tx } from '../transaction';

/**
 * Un livre à l'écran correspond en base à une édition, son œuvre et un exemplaire : les séries
 * se rattachent à l'œuvre et les prêts à l'exemplaire. L'identifiant du livre est celui de l'édition.
 */
export interface CatalogRepository {
  /** `known` évite de relire tous les noms à chaque œuvre d'un import. */
  insert(tx: Tx, input: BookInput, coverId: string | null, known?: KnownNames): Promise<string>;
  /** Toutes les œuvres d'une collection, dans l'ordre d'ajout. */
  readAll(collectionId: string): Promise<StoredWork[]>;
  update(tx: Tx, id: string, input: BookInput): Promise<void>;
  /**
   * Œuvres ayant un ISBN et auxquelles il manque une information ou la couverture, par titre, dans toutes les collections.
   * Celles synchronisées sans échec depuis `since` sont laissées de côté ; null les garde toutes.
   */
  listIncomplete(since: string | null): Promise<{ id: string; collectionId: string }[]>;
  /** Séries synchronisées depuis cette date. */
  seriesSyncedSince(since: string): Promise<string[]>;
  /** Retient le résultat d'une synchronisation : la date n'avance que si toutes les sources ont répondu. */
  setSynced(tx: Tx, kind: 'books' | 'series', id: string, complete: boolean): Promise<void>;
  /** Séries de ces œuvres, sans doublon, par ordre alphabétique. */
  seriesOf(bookIds: string[]): Promise<string[]>;
  seriesNames(): Promise<string[]>;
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
  /** Lignes de la liste : une série réunie compte pour une. */
  count(query: Pick<CollectionQuery, 'collectionId' | 'search' | 'collapsed'>): Promise<number>;
  /** Découpage de la liste, dans son ordre. Une seule section sans nom pour une recherche ou un tri par ajout. */
  sections(query: CollectionQuery): Promise<ListSection[]>;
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

/** Noms déjà lus pendant une transaction, par table puis par forme comparable. */
export type KnownNames = Map<string, Map<string, { id: string; name: string }>>;

/** Tri des œuvres seules ; le tri par série passe par `seriesPage`. */
const order = (sort: Exclude<CollectionQuery['sort'], 'SERIES'>, reversed: boolean) => {
  const [up, down] = reversed ? ['DESC', 'ASC'] : ['ASC', 'DESC'];
  return {
    TITLE: `d.titles ${up}, e.id ${up}`,
    AUTHOR: `d.author_key = '', d.author_key ${up}, d.titles ${up}, e.id ${up}`,
    YEAR: `e.publication_year IS NULL, e.publication_year ${down}, d.titles ${up}, e.id ${up}`,
    RATING: `e.rating IS NULL, e.rating ${down}, d.titles ${up}, e.id ${up}`,
    ADDED_AT: `e.created_at ${down}, e.id ${up}`,
  }[sort];
};

/** Premier auteur, dans l'ordre alphabétique, des œuvres d'une série `s`. */
const AUTHOR_OF_GROUP = `(SELECT a.display_name FROM series_entries se JOIN edition_coverage ec ON ec.series_entry_id = se.id
  JOIN editions e ON e.id = ec.edition_id JOIN search_documents d ON d.edition_id = e.id
  JOIN work_authors wa ON wa.work_id = e.work_id JOIN authors a ON a.id = wa.author_id
  WHERE se.series_id = s.id AND +e.collection_id = ? AND d.author_key <> '' ORDER BY d.author_key, e.id, wa.display_order LIMIT 1)`;

/** Classe les hors-séries après les tomes numérotés. */
const UNNUMBERED = 100_000;

/** Un livre n'a qu'une série à l'écran. */
const ENTRY_OF_EDITION = `SELECT x.id FROM edition_coverage ec JOIN series_entries x ON x.id = ec.series_entry_id
  WHERE ec.edition_id = e.id ORDER BY x.sort_order, x.id LIMIT 1`;

/** Œuvres d'une collection avec leur série. L'application ne range une œuvre que dans une série : pas de doublon. */
const SERIES_OF_COLLECTION = `FROM editions e LEFT JOIN edition_coverage ec ON ec.edition_id = e.id
  LEFT JOIN series_entries se ON se.id = ec.series_entry_id WHERE e.collection_id = ?`;

export function createCatalogRepository(db: SqlDriver, newId: () => string, now: () => string): CatalogRepository {
  const table = { authors: 'display_name', publishers: 'name', series: 'name' } as const;

  /**
   * Réutilise un nom identique à la casse et aux accents près. S'il était déjà lié à la fiche
   * modifiée (`linked`), une orthographe différente est une correction : elle est enregistrée.
   */
  async function resolveName(
    tx: Tx, kind: keyof typeof table, name: string, linked: (string | null)[], names: KnownNames = new Map(),
  ): Promise<string> {
    const column = table[kind];
    const key = normalizeText(name);
    let byKey = names.get(kind);
    if (!byKey) {
      const rows = await tx.all<{ id: string; name: string }>(`SELECT id, ${column} AS name FROM ${kind}`);
      // À l'envers : de deux noms équivalents, le premier l'emporte.
      byKey = new Map(rows.reverse().map((row) => [normalizeText(row.name), row]));
      names.set(kind, byKey);
    }
    const known = byKey.get(key);
    const at = now();
    if (known) {
      if (known.name !== name && linked.includes(known.id)) {
        await tx.run(`UPDATE ${kind} SET ${column} = ?, updated_at = ? WHERE id = ?`, [name, at, known.id]);
      }
      return known.id;
    }
    const id = newId();
    await tx.run(`INSERT INTO ${kind} (id, ${column}, created_at, updated_at) VALUES (?, ?, ?, ?)`, [id, name, at, at]);
    byKey.set(key, { id, name });
    return id;
  }

  async function writeAuthors(tx: Tx, workId: string, authors: string[], names?: KnownNames) {
    const linked = (await tx.all<{ id: string }>('SELECT author_id AS id FROM work_authors WHERE work_id = ?', [workId]))
      .map((row) => row.id);
    await tx.run('DELETE FROM work_authors WHERE work_id = ?', [workId]);
    for (const [order, name] of authors.entries()) {
      await tx.run(
        `INSERT INTO work_authors (work_id, author_id, role, display_order) VALUES (?, ?, 'AUTHOR', ?)
         ON CONFLICT DO NOTHING`,
        [workId, await resolveName(tx, 'authors', name, linked, names), order],
      );
    }
  }

  /**
   * Le livre est rattaché à son tome par `edition_coverage` : deux exemplaires du même tome, ou deux
   * éditions, partagent ainsi le même numéro.
   */
  async function writeSeries(tx: Tx, id: string, book: BookInput, names?: KnownNames) {
    const linked = (await tx.all<{ id: string }>(
      `SELECT se.series_id AS id FROM edition_coverage ec JOIN series_entries se ON se.id = ec.series_entry_id
       WHERE ec.edition_id = ?`, [id],
    )).map((row) => row.id);
    await tx.run('DELETE FROM edition_coverage WHERE edition_id = ?', [id]);
    if (!book.series) return;
    const seriesId = await resolveName(tx, 'series', book.series, linked, names);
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
      `SELECT e.id, NULL AS grouped, e.title, s.name AS series, se.volume_number AS volume, p.name AS publisher,
         e.publication_year AS year, e.rating, i.id AS coverId, i.relative_path AS coverPath,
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

  /** SQLite ne classe pas les lettres accentuées comme en français : les noms sont préparés ici. */
  const seriesKeys = async () =>
    (await db.all<{ id: string; name: string }>('SELECT id, name FROM series')).map(({ id, name }) => ({ id, key: normalizeText(name) }));

  /**
   * Livres par série puis par tome, les livres sans série à la fin. Les séries sont lues par lots, dans l'ordre,
   * jusqu'à remplir la page : trier toute la collection serait lent.
   */
  async function seriesPage(where: string, params: SqlValue[], reversed: boolean, offset: number, limit: number): Promise<string[]> {
    const down = reversed ? 'DESC' : 'ASC';
    const series = (await seriesKeys())
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.id < b.id ? -1 : 1))
      .map(({ id }) => id);
    if (reversed) series.reverse();
    const found = new Set<string>();
    for (let start = 0, size = 50; start < series.length && found.size < offset + limit; start += size, size *= 2) {
      const rows = await db.all<{ id: string }>(
        `SELECT e.id FROM json_each(?) r CROSS JOIN series_entries se ON se.series_id = r.value
         CROSS JOIN edition_coverage ec ON ec.series_entry_id = se.id CROSS JOIN editions e ON e.id = ec.edition_id
         CROSS JOIN search_documents d ON d.edition_id = e.id
         ${where} ORDER BY r.key, se.volume_number IS NULL, se.sort_order ${down}, d.titles ${down}, e.id`,
        [JSON.stringify(series.slice(start, start + size)), ...params],
      );
      rows.forEach(({ id }) => found.add(id));
    }
    const page = [...found].slice(offset, offset + limit);
    if (page.length === limit) return page;
    const rest = await db.all<{ id: string }>(
      `SELECT e.id FROM editions e JOIN search_documents d ON d.edition_id = e.id
       ${where} AND NOT EXISTS (SELECT 1 FROM edition_coverage ec WHERE ec.edition_id = e.id)
       ORDER BY ${order('TITLE', reversed)} LIMIT ? OFFSET ?`,
      [...params, limit - page.length, Math.max(0, offset - found.size)],
    );
    return [...page, ...rest.map(({ id }) => id)];
  }

  /** Une ligne par série d'au moins deux œuvres, une ligne par autre œuvre. */
  async function collapsedRows<T>(
    { collectionId, sort }: CollectionQuery, columns: string, rest: string, params: SqlValue[],
  ): Promise<T[]> {
    return db.all<T>(
      `WITH names AS MATERIALIZED (SELECT value ->> 'id' AS id, value ->> 'key' AS name FROM json_each(?)),
       books AS MATERIALIZED (
         SELECT e.id, se.series_id AS seriesId, e.publication_year AS year, e.rating, e.created_at AS added ${SERIES_OF_COLLECTION}),
       groups AS MATERIALIZED (
         SELECT b.seriesId, count(*) AS grouped, max(b.year) AS year, max(b.rating) AS rating, max(b.added) AS added,
           ${sort === 'AUTHOR' ? "min(nullif(d.author_key, ''))" : 'NULL'} AS author
         FROM books b ${sort === 'AUTHOR' ? 'JOIN search_documents d ON d.edition_id = b.id' : ''}
         WHERE b.seriesId IS NOT NULL GROUP BY b.seriesId HAVING count(*) > 1)
       SELECT ${columns} FROM (
         SELECT g.seriesId AS id, g.grouped, n.name AS title, n.name AS series, g.author, g.year, g.rating, g.added
         FROM groups g JOIN names n ON n.id = g.seriesId
         UNION ALL
         -- Les titres ne sont lus que pour les œuvres restées seules.
         SELECT b.id, NULL, d.titles, n.name, nullif(d.author_key, ''), b.year, b.rating, b.added
         FROM books b CROSS JOIN search_documents d ON d.edition_id = b.id LEFT JOIN names n ON n.id = b.seriesId
         WHERE b.seriesId IS NULL OR b.seriesId NOT IN (SELECT seriesId FROM groups))
       ${rest}`,
      [JSON.stringify(await seriesKeys()), collectionId, ...params],
    );
  }

  async function collapsedPage(query: CollectionQuery, offset: number, limit: number): Promise<{ id: string; grouped: number | null }[]> {
    const { sort, reversed } = query;
    const [up, down] = reversed ? ['DESC', 'ASC'] : ['ASC', 'DESC'];
    const orders: Record<CollectionQuery['sort'], string> = {
      TITLE: `title ${up}, id ${up}`,
      SERIES: `series IS NULL, series ${up}, title ${up}, id ${up}`,
      AUTHOR: `author IS NULL, author ${up}, title ${up}, id ${up}`,
      YEAR: `year IS NULL, year ${down}, title ${up}, id ${up}`,
      RATING: `rating IS NULL, rating ${down}, title ${up}, id ${up}`,
      ADDED_AT: `added ${down}, id ${up}`,
    };
    return collapsedRows(query, 'id, grouped', `ORDER BY ${orders[sort]} LIMIT ? OFFSET ?`, [limit, offset]);
  }

  /**
   * Séries réunies d'une page, avec leur vignette ou la première couverture de la collection. L'auteur, celui qui
   * place la série dans la liste, n'est lu que pour le tri par auteur.
   */
  async function readGroups(groups: { id: string; grouped: number | null }[], { collectionId, sort }: CollectionQuery): Promise<CollectionItem[]> {
    if (!groups.length) return [];
    const rows = await db.all<{ id: string; title: string; authors: string | null; coverId: string | null; coverPath: string | null }>(
      `SELECT s.id, s.name AS title, ${sort === 'AUTHOR' ? AUTHOR_OF_GROUP : 'NULL'} AS authors, i.id AS coverId, i.relative_path AS coverPath
       FROM series s LEFT JOIN images i ON i.id = COALESCE(s.image_id, (SELECT e.cover_image_id FROM series_entries se
         JOIN edition_coverage ec ON ec.series_entry_id = se.id JOIN editions e ON e.id = ec.edition_id
         WHERE se.series_id = s.id AND e.cover_image_id IS NOT NULL AND +e.collection_id = ? ORDER BY se.sort_order, e.id LIMIT 1))
       WHERE s.id IN (SELECT value FROM json_each(?))`,
      [...(sort === 'AUTHOR' ? [collectionId] : []), collectionId, JSON.stringify(groups.map(({ id }) => id))],
    );
    const counts = new Map(groups.map(({ id, grouped }) => [id, grouped]));
    return rows.map(({ id, title, authors, coverId, coverPath }) => ({
      id, title, authors, grouped: counts.get(id) ?? null, cover: toImageRef(coverId, coverPath),
      series: null, volume: null, publisher: null, year: null, rating: null,
    }));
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
    async insert(tx, book, coverId, names) {
      const [workId, id] = [newId(), newId()];
      const at = now();
      await tx.run(
        "INSERT INTO works (id, title, work_type, description, created_at, updated_at) VALUES (?, ?, 'BOOK', ?, ?, ?)",
        [workId, book.title, book.summary, at, at],
      );
      await writeAuthors(tx, workId, book.authors, names);
      await tx.run(
        `INSERT INTO editions (id, work_id, title, isbn, isbn13, publisher_id, publication_date, cover_image_id,
           collection_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, workId, book.title, book.isbn, isbn13(book.isbn),
          book.publisher && (await resolveName(tx, 'publishers', book.publisher, [], names)),
          book.year === null ? null : String(book.year), coverId, book.collectionId, at, at,
        ],
      );
      await tx.run('INSERT INTO copies (id, edition_id, created_at, updated_at) VALUES (?, ?, ?, ?)', [newId(), id, at, at]);
      await writeSeries(tx, id, book, names);
      return id;
    },
    async readAll(collectionId) {
      const rows = await db.all<Omit<StoredWork, 'authors'> & { authors: string }>(
        `SELECT e.title, s.name AS series, se.volume_number AS volume, p.name AS publisher, e.publication_year AS year, e.isbn,
           e.rating, w.description AS summary,
           (SELECT json_group_array(name) FROM (SELECT a.display_name AS name FROM work_authors wa
              JOIN authors a ON a.id = wa.author_id WHERE wa.work_id = e.work_id
              GROUP BY a.id ORDER BY min(wa.display_order))) AS authors
         FROM editions e JOIN works w ON w.id = e.work_id LEFT JOIN publishers p ON p.id = e.publisher_id
         LEFT JOIN series_entries se ON se.id = (${ENTRY_OF_EDITION}) LEFT JOIN series s ON s.id = se.series_id
         WHERE e.collection_id = ? ORDER BY e.created_at, e.rowid`,
        [collectionId],
      );
      return rows.map((row) => ({ ...row, authors: JSON.parse(row.authors) as string[] }));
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
        `UPDATE editions SET last_synced_at = CASE WHEN isbn13 IS ? THEN last_synced_at END,
           sync_failed = CASE WHEN isbn13 IS ? THEN sync_failed ELSE 0 END,
           collection_id = ?, title = ?, isbn = ?, isbn13 = ?, publisher_id = ?,
           publication_date = CASE WHEN publication_year IS ? THEN publication_date ELSE ? END, updated_at = ?
         WHERE id = ?`,
        [
          isbn13(book.isbn), isbn13(book.isbn), book.collectionId, book.title, book.isbn, isbn13(book.isbn),
          book.publisher && (await resolveName(tx, 'publishers', book.publisher, [row.publisherId])),
          book.year, book.year === null ? null : String(book.year), at, id,
        ],
      );
      await writeSeries(tx, id, book);
    },
    listIncomplete: (since) =>
      db.all(
        `SELECT e.id, e.collection_id AS collectionId FROM editions e JOIN works w ON w.id = e.work_id JOIN search_documents d ON d.edition_id = e.id
         WHERE e.isbn13 IS NOT NULL AND (? IS NULL OR e.sync_failed OR e.last_synced_at IS NULL OR e.last_synced_at < ?)
           AND (e.cover_image_id IS NULL OR e.publisher_id IS NULL
           OR e.publication_year IS NULL OR w.description IS NULL OR d.author_key = ''
           OR NOT EXISTS (SELECT 1 FROM edition_coverage ec JOIN series_entries se ON se.id = ec.series_entry_id
             WHERE ec.edition_id = e.id AND se.volume_number IS NOT NULL))
         ORDER BY ${order('TITLE', false)}`,
        [since, since],
      ),
    seriesSyncedSince: async (since) =>
      (await db.all<{ id: string }>('SELECT id FROM series WHERE last_synced_at >= ?', [since])).map(({ id }) => id),
    async setSynced(tx, kind, id, complete) {
      if (kind === 'series') {
        if (complete) await tx.run('UPDATE series SET last_synced_at = ? WHERE id = ?', [now(), id]);
        return;
      }
      // Sans ISBN, rien n'a été cherché.
      await tx.run(
        `UPDATE editions SET last_synced_at = CASE WHEN ? THEN ? ELSE last_synced_at END, sync_failed = ?
         WHERE id = ? AND isbn13 IS NOT NULL`,
        [complete ? 1 : 0, now(), complete ? 0 : 1, id],
      );
    },
    async seriesOf(bookIds) {
      const rows = await db.all<{ id: string; name: string }>(
        `SELECT DISTINCT s.id, s.name FROM json_each(?) b JOIN edition_coverage ec ON ec.edition_id = b.value
         JOIN series_entries se ON se.id = ec.series_entry_id JOIN series s ON s.id = se.series_id`,
        [JSON.stringify(bookIds)],
      );
      return rows.map(({ id, name }) => ({ id, key: normalizeText(name) })).sort((x, y) => (x.key < y.key ? -1 : 1)).map(({ id }) => id);
    },
    seriesNames: async () => (await db.all<{ name: string }>('SELECT name FROM series')).map(({ name }) => name),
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
      const row = await first<Omit<Book, 'authors' | 'cover' | 'syncFailed'> & { syncFailed: number; workId: string; coverId: string | null; coverPath: string | null }>(
        db,
        `SELECT e.id, e.collection_id AS collectionId, k.name AS collection, e.work_id AS workId, e.title, s.name AS series, se.volume_number AS volume, p.name AS publisher,
           e.publication_year AS year, e.isbn, e.rating,
           e.last_synced_at AS lastSyncedAt, e.sync_failed AS syncFailed, w.description AS summary, i.id AS coverId, i.relative_path AS coverPath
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
      return {
        ...book, syncFailed: book.syncFailed === 1, authors: authors.map((author) => author.name), cover: toImageRef(coverId, coverPath),
      };
    },
    findByIsbn: (isbn) =>
      db.all(
        `SELECT e.id, e.title, e.collection_id AS collectionId, k.name AS collection
         FROM editions e JOIN collections k ON k.id = e.collection_id WHERE e.isbn13 = ? ORDER BY e.created_at`,
        [toIsbn13(isbn)],
      ),
    async list(query, offset, limit) {
      let page: { id: string; grouped: number | null }[];
      if (isCollapsed(query)) page = await collapsedPage(query, offset, limit);
      else {
        const { where, params } = filter(query);
        const { sort, reversed } = query;
        const ids = sort === 'SERIES'
          ? await seriesPage(where, params, reversed, offset, limit)
          : (await db.all<{ id: string }>(
              `SELECT e.id FROM editions e JOIN search_documents d ON d.edition_id = e.id ${where}
               ORDER BY ${order(sort, reversed)} LIMIT ? OFFSET ?`,
              [...params, limit, offset],
            )).map(({ id }) => id);
        page = ids.map((id) => ({ id, grouped: null }));
      }
      // Le détail n'est lu que pour la page choisie : auteurs et séries de tous les livres seraient trop longs à lire.
      const books = page.filter(({ grouped }) => grouped === null).map(({ id }) => id);
      const items = [
        ...(books.length ? await readItems('WHERE e.id IN (SELECT value FROM json_each(?))', 'e.id', [JSON.stringify(books)]) : []),
        ...(await readGroups(page.filter(({ grouped }) => grouped !== null), query)),
      ];
      const byId = new Map(items.map((item) => [item.id, item]));
      return page.flatMap(({ id }) => byId.get(id) ?? []);
    },
    seriesBooks: (seriesId, collectionId) =>
      readItems('WHERE se.series_id = ? AND e.collection_id = ?', 'se.sort_order, d.titles, e.id', [seriesId, collectionId]),
    async listSeries(collectionId) {
      // Le « + » écarte l'index des collections : SQLite relirait toute la collection pour chaque série.
      const inCollection = collectionId === undefined ? '' : 'WHERE +e.collection_id = ?';
      // Avec un seul min(), SQLite prend `firstCover` sur la ligne de ce minimum : la première couverture de la série.
      const rows = await db.all<{
        id: string; name: string; books: number; volumes: string | null; total: number | null;
        totalIsManual: number; wikipediaUrl: string | null;
        pictureId: string | null; picturePath: string | null; coverId: string | null; coverPath: string | null;
      }>(
        `SELECT s.id, s.name, s.total_volumes AS total, s.total_is_manual AS totalIsManual, s.wikipedia_url AS wikipediaUrl,
           b.books, b.volumes, p.id AS pictureId, p.relative_path AS picturePath, c.id AS coverId, c.relative_path AS coverPath
         FROM (SELECT se.series_id AS seriesId, count(*) AS books, group_concat(CAST(se.volume_number AS INTEGER)) AS volumes,
             min(CASE WHEN e.cover_image_id IS NOT NULL THEN se.sort_order END) AS firstCovered, e.cover_image_id AS firstCover
           FROM series_entries se JOIN edition_coverage ec ON ec.series_entry_id = se.id JOIN editions e ON e.id = ec.edition_id
           ${inCollection} GROUP BY se.series_id) b
         JOIN series s ON s.id = b.seriesId LEFT JOIN images p ON p.id = s.image_id LEFT JOIN images c ON c.id = b.firstCover`,
        collectionId === undefined ? [] : [collectionId],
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
      if (isCollapsed(query)) {
        return (await first<{ n: number }>(
          db,
          `SELECT COALESCE(sum(CASE WHEN seriesId IS NULL THEN books ELSE 1 END), 0) AS n FROM (
             SELECT se.series_id AS seriesId, count(*) AS books
             ${SERIES_OF_COLLECTION} GROUP BY se.series_id)`,
          [query.collectionId],
        ))!.n;
      }
      const { where, params } = filter(query);
      return (await first<{ n: number }>(
        db, `SELECT count(*) AS n FROM editions e JOIN search_documents d ON d.edition_id = e.id ${where}`, params,
      ))!.n;
    },
    async sections(query) {
      const { collectionId, sort, reversed, search } = query;
      if (sort === 'ADDED_AT' || search.trim()) return [{ label: '', count: await this.count(query) }];
      const untitled = UNTITLED[sort];
      let rows: { label: string | null; count: number }[];
      if (isCollapsed(query)) {
        const label = { TITLE: letter('title'), SERIES: letter('series'), AUTHOR: letter('author'), YEAR: 'year', RATING: "rating || ' ★'" }[sort];
        rows = await collapsedRows(query, `${label} AS label, count(*) AS count`, 'GROUP BY 1', []);
      } else if (sort === 'SERIES') {
        const letters = new Map((await seriesKeys()).map(({ id, key }) => [id, letterOf(key)]));
        const counts = await db.all<{ id: string | null; count: number }>(
          `SELECT se.series_id AS id, count(*) AS count ${SERIES_OF_COLLECTION} GROUP BY se.series_id`, [collectionId],
        );
        rows = counts.map(({ id, count }) => ({ label: id && letters.get(id)!, count }));
      } else {
        const label = { TITLE: letter('d.titles'), AUTHOR: letter("nullif(d.author_key, '')"), YEAR: 'e.publication_year', RATING: "e.rating || ' ★'" }[sort];
        rows = await db.all(
          `SELECT ${label} AS label, count(*) AS count FROM editions e JOIN search_documents d ON d.edition_id = e.id
           WHERE e.collection_id = ? GROUP BY 1`,
          [collectionId],
        );
      }
      // Les années vont de la plus récente à la plus ancienne, les notes de la meilleure à la moins bonne.
      return orderSections(rows, untitled, sort === 'YEAR' || sort === 'RATING' ? !reversed : reversed);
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

/** Même découpage que `letterOf`, en SQL ; NULL reste NULL. */
const letter = (column: string) =>
  `CASE WHEN ${column} < 'a' THEN '#' WHEN substr(${column}, 1, 1) <= 'z' THEN upper(substr(${column}, 1, 1)) WHEN ${column} IS NOT NULL THEN '${OTHERS}' END`;

/** Une recherche montre toutes les œuvres trouvées, même réunies d'habitude. */
const isCollapsed = ({ collapsed, search }: Pick<CollectionQuery, 'collapsed' | 'search'>) => collapsed && !search.trim();

const toImageRef = (id: string | null, relativePath: string | null): ImageRef | null =>
  id && relativePath ? { id, relativePath } : null;
