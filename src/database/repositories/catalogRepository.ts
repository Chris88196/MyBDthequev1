import { toIsbn13 } from '@/services/isbn/isbn';
import type {
  AuthorRole, CollectionItem, CollectionQuery, Copy, CopyInput, DeletionImpact, EditionDetails, EditionInput,
  EditionType, ImageRef, WorkInput, WorkType,
} from '@/types/catalog';
import { normalizeText } from '@/utils/text';

import { first, type SqlDriver } from '../driver';
import type { Tx } from '../transaction';

const CURRENCY = 'EUR';

export interface CatalogRepository {
  insertWork(tx: Tx, input: WorkInput): Promise<string>;
  updateWork(tx: Tx, id: string, input: WorkInput): Promise<void>;
  insertEdition(tx: Tx, workId: string, input: EditionInput, coverId: string | null): Promise<string>;
  updateEdition(tx: Tx, id: string, input: EditionInput): Promise<void>;
  setCover(tx: Tx, editionId: string, coverId: string | null): Promise<void>;
  /** Supprime l'édition et ses exemplaires ; renvoie l'œuvre concernée. */
  deleteEdition(tx: Tx, id: string): Promise<string>;
  deleteWork(tx: Tx, id: string): Promise<void>;
  insertCopy(tx: Tx, editionId: string, input: CopyInput): Promise<string>;
  updateCopy(tx: Tx, id: string, input: CopyInput): Promise<void>;
  deleteCopy(tx: Tx, id: string): Promise<void>;
  deleteUnusedNames(tx: Tx): Promise<void>;
  getEdition(id: string): Promise<EditionDetails | null>;
  getWork(id: string): Promise<WorkInput | null>;
  getCopy(id: string): Promise<Copy | null>;
  countCopyHistory(copyId: string): Promise<number>;
  deletionImpact(db: Pick<SqlDriver, 'all'>, editionId: string): Promise<DeletionImpact>;
  findByIsbn(isbn: string): Promise<{ id: string; title: string }[]>;
  listCollection(query: CollectionQuery, offset: number, limit: number): Promise<CollectionItem[]>;
  countCollection(ownership: CollectionQuery['ownership']): Promise<number>;
  suggest(kind: 'authors' | 'publishers', text: string): Promise<string[]>;
}

const OWNED = 'EXISTS (SELECT 1 FROM copies c WHERE c.edition_id = e.id)';
const ORDER: Record<CollectionQuery['sort'], string> = {
  TITLE: 'd.titles, e.id',
  ADDED_AT: 'e.created_at DESC, e.id',
  YEAR: 'e.publication_year IS NULL, e.publication_year DESC, d.titles, e.id',
};
const COPY_COLUMNS = `id, edition_id AS editionId, acquisition_date AS acquisitionDate,
  purchase_price_cents AS purchasePriceCents, physical_condition AS condition, location,
  personal_comment AS comment, availability_status AS availability`;

export function createCatalogRepository(
  db: SqlDriver,
  newId: () => string,
  now: () => string,
): CatalogRepository {
  const table = { authors: 'display_name', publishers: 'name' } as const;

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

  async function writeAuthors(tx: Tx, workId: string, authors: WorkInput['authors']) {
    const linked = (await tx.all<{ id: string }>('SELECT author_id AS id FROM work_authors WHERE work_id = ?', [workId]))
      .map((row) => row.id);
    await tx.run('DELETE FROM work_authors WHERE work_id = ?', [workId]);
    for (const [order, author] of authors.entries()) {
      await tx.run(
        `INSERT INTO work_authors (work_id, author_id, role, display_order) VALUES (?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        [workId, await resolveName(tx, 'authors', author.name, linked), author.role, order],
      );
    }
  }

  async function editionValues(tx: Tx, workId: string, input: EditionInput, publisherId: string | null) {
    const work = await first<{ title: string }>(tx, 'SELECT title FROM works WHERE id = ?', [workId]);
    if (!work) throw new Error("L'œuvre n'existe plus.");
    return [
      input.title ?? work.title,
      input.isbn,
      input.isbn && toIsbn13(input.isbn),
      input.publisher && (await resolveName(tx, 'publishers', input.publisher, [publisherId])),
      input.publicationDate, input.editionType, input.pageCount, input.format, input.language,
    ];
  }

  const copyValues = (c: CopyInput) => [
    c.acquisitionDate, c.purchasePriceCents, c.purchasePriceCents === null ? null : CURRENCY,
    c.condition, c.location, c.comment,
  ];

  async function getWork(id: string): Promise<WorkInput | null> {
    const row = await first<Omit<WorkInput, 'authors'> & { workType: WorkType }>(
      db,
      `SELECT title, original_title AS originalTitle, work_type AS workType, description, genre, language
       FROM works WHERE id = ?`,
      [id],
    );
    if (!row) return null;
    const authors = await db.all<{ name: string; role: AuthorRole }>(
      `SELECT a.display_name AS name, wa.role FROM work_authors wa JOIN authors a ON a.id = wa.author_id
       WHERE wa.work_id = ? ORDER BY wa.display_order`,
      [id],
    );
    return { ...row, authors };
  }

  return {
    async insertWork(tx, w) {
      const id = newId();
      const at = now();
      await tx.run(
        `INSERT INTO works (id, title, original_title, work_type, description, genre, language, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, w.title, w.originalTitle, w.workType, w.description, w.genre, w.language, at, at],
      );
      await writeAuthors(tx, id, w.authors);
      return id;
    },
    async updateWork(tx, id, w) {
      // Une édition sans titre propre porte celui de l'œuvre : elle suit sa correction.
      await tx.run(
        `UPDATE editions SET title = ?, updated_at = ?
         WHERE work_id = ? AND title = (SELECT title FROM works WHERE id = ?) AND title <> ?`,
        [w.title, now(), id, id, w.title],
      );
      await tx.run(
        `UPDATE works SET title = ?, original_title = ?, work_type = ?, description = ?, genre = ?, language = ?,
           updated_at = ? WHERE id = ?`,
        [w.title, w.originalTitle, w.workType, w.description, w.genre, w.language, now(), id],
      );
      await writeAuthors(tx, id, w.authors);
    },
    async insertEdition(tx, workId, input, coverId) {
      const id = newId();
      const at = now();
      await tx.run(
        `INSERT INTO editions (title, isbn, isbn13, publisher_id, publication_date, edition_type, page_count, format,
           language, id, work_id, cover_image_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...(await editionValues(tx, workId, input, null)), id, workId, coverId, at, at],
      );
      return id;
    },
    async updateEdition(tx, id, input) {
      const row = await first<{ workId: string; publisherId: string | null }>(
        tx, 'SELECT work_id AS workId, publisher_id AS publisherId FROM editions WHERE id = ?', [id],
      );
      if (!row) throw new Error("L'édition n'existe plus.");
      await tx.run(
        `UPDATE editions SET title = ?, isbn = ?, isbn13 = ?, publisher_id = ?, publication_date = ?,
           edition_type = ?, page_count = ?, format = ?, language = ?, updated_at = ? WHERE id = ?`,
        [...(await editionValues(tx, row.workId, input, row.publisherId)), now(), id],
      );
    },
    async setCover(tx, editionId, coverId) {
      await tx.run('UPDATE editions SET cover_image_id = ?, updated_at = ? WHERE id = ?', [coverId, now(), editionId]);
    },
    async deleteEdition(tx, id) {
      const row = await first<{ workId: string }>(tx, 'SELECT work_id AS workId FROM editions WHERE id = ?', [id]);
      if (!row) throw new Error("L'édition n'existe plus.");
      await tx.run('DELETE FROM copies WHERE edition_id = ?', [id]);
      await tx.run('DELETE FROM editions WHERE id = ?', [id]);
      return row.workId;
    },
    async deleteWork(tx, id) {
      await tx.run('DELETE FROM works WHERE id = ?', [id]);
    },
    async insertCopy(tx, editionId, input) {
      const id = newId();
      const at = now();
      await tx.run(
        `INSERT INTO copies (acquisition_date, purchase_price_cents, currency, physical_condition, location,
           personal_comment, id, edition_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...copyValues(input), id, editionId, at, at],
      );
      return id;
    },
    async updateCopy(tx, id, input) {
      await tx.run(
        `UPDATE copies SET acquisition_date = ?, purchase_price_cents = ?, currency = ?, physical_condition = ?,
           location = ?, personal_comment = ?, updated_at = ? WHERE id = ?`,
        [...copyValues(input), now(), id],
      );
    },
    async deleteCopy(tx, id) {
      await tx.run('DELETE FROM copies WHERE id = ?', [id]);
    },
    async deleteUnusedNames(tx) {
      await tx.run('DELETE FROM authors WHERE id NOT IN (SELECT author_id FROM work_authors)');
      await tx.run(
        `DELETE FROM publishers WHERE website IS NULL
           AND id NOT IN (SELECT publisher_id FROM editions WHERE publisher_id IS NOT NULL)`,
      );
    },
    getWork,
    async getEdition(id) {
      const row = await first<{
        workId: string; title: string; isbn: string | null; publisher: string | null; publicationDate: string | null;
        editionType: EditionType; pageCount: number | null; format: string | null; language: string | null;
        coverId: string | null; coverPath: string | null;
      }>(
        db,
        `SELECT e.work_id AS workId, e.title, e.isbn, p.name AS publisher, e.publication_date AS publicationDate,
           e.edition_type AS editionType, e.page_count AS pageCount, e.format, e.language,
           i.id AS coverId, i.relative_path AS coverPath
         FROM editions e LEFT JOIN publishers p ON p.id = e.publisher_id LEFT JOIN images i ON i.id = e.cover_image_id
         WHERE e.id = ?`,
        [id],
      );
      const work = row && (await getWork(row.workId));
      if (!row || !work) return null;
      const { workId, coverId, coverPath, ...edition } = row;
      return {
        id,
        workId,
        work,
        edition,
        cover: toImageRef(coverId, coverPath),
        copies: await db.all<Copy>(
          `SELECT ${COPY_COLUMNS} FROM copies WHERE edition_id = ? ORDER BY created_at, id`,
          [id],
        ),
        otherEditions: await db.all(
          `SELECT e.id, e.title, p.name AS publisher, e.publication_year AS year,
             (SELECT count(*) FROM copies c WHERE c.edition_id = e.id) AS copyCount
           FROM editions e LEFT JOIN publishers p ON p.id = e.publisher_id
           WHERE e.work_id = ? AND e.id <> ? ORDER BY e.publication_date, e.id`,
          [workId, id],
        ),
      };
    },
    getCopy: (id) => first<Copy>(db, `SELECT ${COPY_COLUMNS} FROM copies WHERE id = ?`, [id]),
    async countCopyHistory(copyId) {
      return (await first<{ n: number }>(db, 'SELECT count(*) AS n FROM loans WHERE copy_id = ?', [copyId]))!.n;
    },
    async deletionImpact(reader, editionId) {
      const row = (await first<{ copies: number; loans: number; readings: number; wishes: number; others: number; workReadings: number }>(
        reader,
        `SELECT (SELECT count(*) FROM copies WHERE edition_id = e.id) AS copies,
           (SELECT count(*) FROM loans l JOIN copies c ON c.id = l.copy_id WHERE c.edition_id = e.id) AS loans,
           (SELECT count(*) FROM reading_records WHERE edition_id = e.id) AS readings,
           (SELECT count(*) FROM wishlist WHERE edition_id = e.id) AS wishes,
           (SELECT count(*) FROM editions o WHERE o.work_id = e.work_id AND o.id <> e.id) AS others,
           (SELECT count(*) FROM reading_records WHERE work_id = e.work_id) AS workReadings
         FROM editions e WHERE e.id = ?`,
        [editionId],
      ));
      if (!row) throw new Error("L'édition n'existe plus.");
      const last = row.others === 0;
      return {
        copies: row.copies,
        deletesWork: last,
        blockers: { loans: row.loans, readings: last ? row.workReadings : row.readings, wishes: row.wishes },
      };
    },
    findByIsbn: (isbn) =>
      db.all('SELECT id, title FROM editions WHERE isbn13 = ? ORDER BY created_at', [toIsbn13(isbn)]),
    async listCollection({ ownership, sort }, offset, limit) {
      const rows = await db.all<Omit<CollectionItem, 'cover'> & { coverId: string | null; coverPath: string | null }>(
        `SELECT e.id AS editionId, e.title, p.name AS publisher, e.publication_year AS year,
           i.id AS coverId, i.relative_path AS coverPath,
           (SELECT count(*) FROM copies c WHERE c.edition_id = e.id) AS copyCount,
           (SELECT group_concat(name, ', ') FROM (SELECT DISTINCT a.display_name AS name FROM work_authors wa
              JOIN authors a ON a.id = wa.author_id WHERE wa.work_id = e.work_id ORDER BY wa.display_order)) AS authors
         FROM editions e JOIN search_documents d ON d.edition_id = e.id
         LEFT JOIN publishers p ON p.id = e.publisher_id LEFT JOIN images i ON i.id = e.cover_image_id
         ${ownership === 'OWNED' ? `WHERE ${OWNED}` : ''}
         ORDER BY ${ORDER[sort]} LIMIT ? OFFSET ?`,
        [limit, offset],
      );
      return rows.map(({ coverId, coverPath, ...item }) => ({ ...item, cover: toImageRef(coverId, coverPath) }));
    },
    async countCollection(ownership) {
      const where = ownership === 'OWNED' ? `WHERE ${OWNED}` : '';
      return (await first<{ n: number }>(db, `SELECT count(*) AS n FROM editions e ${where}`))!.n;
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
