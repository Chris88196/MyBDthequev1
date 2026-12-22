import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0001: Migration = {
  version: 1,
  name: 'catalogue',
  sql: `
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,              -- JSON
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE images (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  file_name TEXT NOT NULL,
  relative_path TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg','image/webp','image/png')),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  file_size INTEGER NOT NULL CHECK (file_size > 0),
  image_type TEXT NOT NULL CHECK (image_type IN ('COVER','OTHER')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE publishers (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  website TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_publishers_name ON publishers(name COLLATE NOCASE);

CREATE TABLE authors (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  first_name TEXT,
  last_name TEXT,
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_authors_display_name ON authors(display_name COLLATE NOCASE);

CREATE TABLE external_sources (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL UNIQUE,
  base_url TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 0 CHECK (is_enabled IN (0,1)),
  configuration TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(configuration)), -- jamais de clé API
  last_successful_request TEXT,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE works (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  original_title TEXT,
  work_type TEXT NOT NULL CHECK (work_type IN ('BD','MANGA','NOVEL','BOOK','OTHER')),
  description TEXT,
  genre TEXT,
  language TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_works_title ON works(title COLLATE NOCASE);
CREATE INDEX idx_works_type_genre ON works(work_type, genre);

CREATE TABLE work_authors (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES authors(id) ON DELETE RESTRICT,
  role TEXT NOT NULL CHECK (role IN ('WRITER','ARTIST','ILLUSTRATOR','TRANSLATOR','AUTHOR','OTHER')),
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (work_id, author_id, role)
) STRICT, WITHOUT ROWID;
CREATE INDEX idx_work_authors_author ON work_authors(author_id);

CREATE TABLE editions (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  isbn TEXT,
  isbn13 TEXT CHECK (isbn13 IS NULL OR isbn13 GLOB '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  publisher_id TEXT REFERENCES publishers(id) ON DELETE RESTRICT,
  publication_date TEXT CHECK (publication_date IS NULL
    OR publication_date GLOB '[0-9][0-9][0-9][0-9]'
    OR publication_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]'
    OR publication_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  publication_year INTEGER GENERATED ALWAYS AS (CAST(substr(publication_date, 1, 4) AS INTEGER)) VIRTUAL,
  edition_type TEXT NOT NULL DEFAULT 'OTHER'
    CHECK (edition_type IN ('ORIGINAL','REISSUE','OMNIBUS','COLLECTOR','POCKET','OTHER')),
  page_count INTEGER CHECK (page_count IS NULL OR page_count > 0),
  format TEXT,
  language TEXT,
  cover_image_id TEXT REFERENCES images(id) ON DELETE SET NULL,
  external_identifier TEXT,
  external_source TEXT,             -- provider_type d'origine
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_editions_work ON editions(work_id);
CREATE INDEX idx_editions_title ON editions(title COLLATE NOCASE);
CREATE INDEX idx_editions_isbn ON editions(isbn) WHERE isbn IS NOT NULL;
CREATE INDEX idx_editions_isbn13 ON editions(isbn13) WHERE isbn13 IS NOT NULL;
CREATE INDEX idx_editions_publisher ON editions(publisher_id);
CREATE INDEX idx_editions_year ON editions(publication_year);
CREATE INDEX idx_editions_created ON editions(created_at);
CREATE INDEX idx_editions_cover ON editions(cover_image_id);
CREATE INDEX idx_editions_external ON editions(external_source, external_identifier)
  WHERE external_identifier IS NOT NULL;

CREATE TABLE copies (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  edition_id TEXT NOT NULL REFERENCES editions(id) ON DELETE RESTRICT,
  acquisition_date TEXT,
  purchase_price_cents INTEGER CHECK (purchase_price_cents IS NULL OR purchase_price_cents >= 0),
  currency TEXT CHECK (currency IS NULL OR length(currency) = 3),
  physical_condition TEXT CHECK (physical_condition IS NULL
    OR physical_condition IN ('NEW','VERY_GOOD','GOOD','FAIR','POOR')),
  location TEXT,
  personal_comment TEXT,
  availability_status TEXT NOT NULL DEFAULT 'AVAILABLE'
    CHECK (availability_status IN ('AVAILABLE','LOANED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (purchase_price_cents IS NULL OR currency IS NOT NULL)
) STRICT;
CREATE INDEX idx_copies_edition ON copies(edition_id);
CREATE INDEX idx_copies_status ON copies(availability_status);

CREATE TABLE series (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT,
  main_language TEXT,
  genre TEXT,
  total_volumes INTEGER CHECK (total_volumes IS NULL OR total_volumes > 0),
  is_followed INTEGER NOT NULL DEFAULT 0 CHECK (is_followed IN (0,1)),
  automatic_updates_enabled INTEGER NOT NULL DEFAULT 0 CHECK (automatic_updates_enabled IN (0,1)),
  preferred_source_id TEXT REFERENCES external_sources(id) ON DELETE SET NULL,
  last_checked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_series_name ON series(name COLLATE NOCASE);
CREATE INDEX idx_series_source ON series(preferred_source_id);

CREATE TABLE series_entries (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  series_id TEXT NOT NULL REFERENCES series(id) ON DELETE RESTRICT,
  work_id TEXT REFERENCES works(id) ON DELETE SET NULL,
  volume_number REAL,               -- NULL pour un hors-série non numéroté
  volume_number_end REAL,           -- tome double 7-8 : 7 et 8
  volume_label TEXT,                -- libellé affiché : "HS 1", "7-8"
  sort_order REAL NOT NULL,
  title TEXT,
  publication_status TEXT NOT NULL CHECK (publication_status IN
    ('PLANNED','ANNOUNCED','RELEASE_DATE_KNOWN','PUBLISHED','CANCELLED','DISCONTINUED')),
  expected_publication_date TEXT,
  actual_publication_date TEXT,
  is_special_volume INTEGER NOT NULL DEFAULT 0 CHECK (is_special_volume IN (0,1)),
  external_identifier TEXT,
  source_id TEXT REFERENCES external_sources(id) ON DELETE SET NULL,
  detected_at TEXT,                 -- rempli si ajouté par une actualisation
  acknowledged_at TEXT,             -- nouveauté vue par l'utilisateur
  created_at TEXT NOT NULL,
  last_updated_at TEXT NOT NULL,
  CHECK (volume_number_end IS NULL OR volume_number_end > volume_number),
  CHECK (volume_number IS NOT NULL OR volume_label IS NOT NULL OR title IS NOT NULL)
) STRICT;
CREATE INDEX idx_entries_series ON series_entries(series_id, sort_order);
CREATE INDEX idx_entries_work ON series_entries(work_id);
CREATE INDEX idx_entries_status_date ON series_entries(publication_status, expected_publication_date);
CREATE UNIQUE INDEX uq_entries_number ON series_entries(series_id, volume_number)
  WHERE is_special_volume = 0 AND volume_number IS NOT NULL;
CREATE UNIQUE INDEX uq_entries_external ON series_entries(series_id, source_id, external_identifier)
  WHERE external_identifier IS NOT NULL AND source_id IS NOT NULL;

CREATE TABLE edition_coverage (
  edition_id TEXT NOT NULL REFERENCES editions(id) ON DELETE CASCADE,
  series_entry_id TEXT NOT NULL REFERENCES series_entries(id) ON DELETE CASCADE,
  PRIMARY KEY (edition_id, series_entry_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX idx_coverage_entry ON edition_coverage(series_entry_id);

-- Un tome est possédé si un exemplaire existe pour une édition de son œuvre,
-- ou pour une édition (intégrale) qui le couvre.
CREATE VIEW v_series_entry_ownership AS
SELECT se.id AS series_entry_id, se.series_id, se.publication_status, se.is_special_volume,
  (EXISTS (SELECT 1 FROM editions e JOIN copies c ON c.edition_id = e.id
           WHERE e.work_id = se.work_id)
   OR EXISTS (SELECT 1 FROM edition_coverage ec JOIN copies c ON c.edition_id = ec.edition_id
              WHERE ec.series_entry_id = se.id)) AS is_owned
FROM series_entries se;

CREATE VIEW v_series_progress AS
SELECT s.id AS series_id,
  COALESCE(SUM(o.publication_status = 'PUBLISHED' AND o.is_special_volume = 0), 0) AS published_count,
  COALESCE(SUM(o.is_owned AND o.is_special_volume = 0), 0) AS owned_count,
  COALESCE(SUM(o.publication_status = 'PUBLISHED' AND o.is_special_volume = 0 AND NOT o.is_owned), 0) AS missing_count,
  COALESCE(SUM(o.publication_status = 'PUBLISHED' AND o.is_special_volume = 1 AND NOT o.is_owned), 0) AS missing_special_count,
  COALESCE(SUM(o.publication_status IN ('PLANNED','ANNOUNCED','RELEASE_DATE_KNOWN')), 0) AS upcoming_count
FROM series s LEFT JOIN v_series_entry_ownership o ON o.series_id = s.id
GROUP BY s.id;

-- UUID fixes : identiques sur tous les appareils, donc stables à l'import.
INSERT INTO external_sources (id, name, provider_type, base_url, is_enabled, updated_at) VALUES
 ('00000000-0000-4000-8000-000000000001','BnF Catalogue général','BNF_SRU','https://catalogue.bnf.fr/api/SRU',1,'2026-01-01T00:00:00.000Z'),
 ('00000000-0000-4000-8000-000000000002','Wikidata','WIKIDATA','https://query.wikidata.org/sparql',1,'2026-01-01T00:00:00.000Z'),
 ('00000000-0000-4000-8000-000000000003','Open Library','OPEN_LIBRARY','https://openlibrary.org',1,'2026-01-01T00:00:00.000Z'),
 ('00000000-0000-4000-8000-000000000004','Google Books','GOOGLE_BOOKS','https://www.googleapis.com/books/v1',0,'2026-01-01T00:00:00.000Z');
`,
};
