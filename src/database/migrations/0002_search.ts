import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0002: Migration = {
  version: 2,
  name: 'search',
  sql: `
CREATE TABLE search_documents (
  doc_id INTEGER PRIMARY KEY,
  edition_id TEXT NOT NULL UNIQUE REFERENCES editions(id) ON DELETE CASCADE,
  titles TEXT NOT NULL DEFAULT '',      -- édition, œuvre, titre original
  authors TEXT NOT NULL DEFAULT '',
  series TEXT NOT NULL DEFAULT '',      -- noms de séries et libellés de tomes
  publisher TEXT NOT NULL DEFAULT '',
  isbn TEXT NOT NULL DEFAULT ''         -- ISBN-10 et ISBN-13
) STRICT;

CREATE VIRTUAL TABLE search_fts USING fts5(
  titles, authors, series, publisher, isbn,
  content='search_documents', content_rowid='doc_id',
  tokenize='unicode61 remove_diacritics 2', prefix='2 3'
);

CREATE TRIGGER trg_search_ai AFTER INSERT ON search_documents BEGIN
  INSERT INTO search_fts(rowid, titles, authors, series, publisher, isbn)
  VALUES (new.doc_id, new.titles, new.authors, new.series, new.publisher, new.isbn);
END;
CREATE TRIGGER trg_search_ad AFTER DELETE ON search_documents BEGIN
  INSERT INTO search_fts(search_fts, rowid, titles, authors, series, publisher, isbn)
  VALUES ('delete', old.doc_id, old.titles, old.authors, old.series, old.publisher, old.isbn);
END;
CREATE TRIGGER trg_search_au AFTER UPDATE ON search_documents BEGIN
  INSERT INTO search_fts(search_fts, rowid, titles, authors, series, publisher, isbn)
  VALUES ('delete', old.doc_id, old.titles, old.authors, old.series, old.publisher, old.isbn);
  INSERT INTO search_fts(rowid, titles, authors, series, publisher, isbn)
  VALUES (new.doc_id, new.titles, new.authors, new.series, new.publisher, new.isbn);
END;
`,
};
