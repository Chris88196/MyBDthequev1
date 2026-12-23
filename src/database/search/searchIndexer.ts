import { toIsbn10, toIsbn13 } from '@/services/isbn/isbn';
import { normalizeText } from '@/utils/text';

import { first } from '../driver';
import type { Tx } from '../transaction';

interface Source {
  title: string;
  workTitle: string;
  originalTitle: string | null;
  publisher: string | null;
  isbn: string | null;
  authors: string | null;
  series: string | null;
}

/** Recalcule le texte cherchable d'une édition. À appeler dans la transaction qui la modifie. */
export async function indexEdition(tx: Tx, editionId: string): Promise<void> {
  const row = await first<Source>(
    tx,
    `SELECT e.title, w.title AS workTitle, w.original_title AS originalTitle, p.name AS publisher, e.isbn,
       (SELECT group_concat(a.display_name, ' ') FROM work_authors wa JOIN authors a ON a.id = wa.author_id
         WHERE wa.work_id = w.id) AS authors,
       (SELECT group_concat(s.name || ' ' || COALESCE(se.volume_label, CAST(se.volume_number AS INTEGER), ''), ' ')
         FROM series_entries se JOIN series s ON s.id = se.series_id
         WHERE se.work_id = w.id
            OR se.id IN (SELECT series_entry_id FROM edition_coverage WHERE edition_id = e.id)) AS series
     FROM editions e JOIN works w ON w.id = e.work_id LEFT JOIN publishers p ON p.id = e.publisher_id
     WHERE e.id = ?`,
    [editionId],
  );
  if (!row) return;
  // Le titre d'édition reste en tête : la collection est triée sur cette colonne.
  const titles = [...new Set([row.title, row.workTitle, row.originalTitle ?? ''].map(normalizeText))];
  await tx.run(
    `INSERT INTO search_documents (edition_id, titles, authors, series, publisher, isbn) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (edition_id) DO UPDATE SET titles = excluded.titles, authors = excluded.authors,
       series = excluded.series, publisher = excluded.publisher, isbn = excluded.isbn`,
    [
      editionId,
      titles.join(' ').trim(),
      normalizeText(row.authors ?? ''),
      normalizeText(row.series ?? ''),
      normalizeText(row.publisher ?? ''),
      row.isbn ? [toIsbn13(row.isbn), toIsbn10(row.isbn) ?? ''].join(' ').trim() : '',
    ],
  );
}

export async function indexWork(tx: Tx, workId: string): Promise<void> {
  const editions = await tx.all<{ id: string }>('SELECT id FROM editions WHERE work_id = ?', [workId]);
  for (const { id } of editions) await indexEdition(tx, id);
}
