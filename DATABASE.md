# DATABASE.md — Modèle de données SQLite

Conception validée le 22 décembre 2026. Référence fonctionnelle : `specification.md`.
Les blocs SQL ci-dessous sont les migrations proposées, dans leur ordre d'exécution.

## 1. Conventions

| Sujet | Règle |
|---|---|
| Moteur | SQLite 3.53.3 embarqué par expo-sqlite 58, FTS5 activé par défaut |
| Typage | Tables `STRICT` |
| Clés primaires | UUID v4 en `TEXT` (36 caractères, minuscules), générés par `expo-crypto` |
| Horodatages | `TEXT` ISO 8601 UTC (`2026-12-22T10:00:00.000Z`) |
| Dates calendaires | `TEXT` `AAAA-MM-JJ` |
| Dates de publication | Précision variable : `AAAA`, `AAAA-MM` ou `AAAA-MM-JJ` |
| Montants | Entier en centimes + devise ISO 4217 |
| Booléens | `INTEGER` 0/1 |
| ISBN | Stocké sans tiret ; `isbn` = valeur saisie, `isbn13` = forme convertie. Jamais unique |
| `updated_at` | Présent sur toutes les entités fusionnables, renseigné par les repositories |
| Connexion | `PRAGMA foreign_keys = ON` et `journal_mode = WAL` à chaque ouverture |

`foreign_keys` est propre à chaque connexion et vaut OFF par défaut. Or
`withExclusiveTransactionAsync` d'expo-sqlite travaille sur une nouvelle connexion.
Les écritures passent donc par une file unique (`TransactionRunner`) sur la connexion
principale ; cette méthode n'est pas utilisée.

## 2. Relations

```mermaid
erDiagram
  WORKS ||--o{ EDITIONS : "publiée sous"
  WORKS ||--o{ WORK_AUTHORS : ""
  AUTHORS ||--o{ WORK_AUTHORS : ""
  COLLECTIONS ||--o{ EDITIONS : "rangée dans"
  PUBLISHERS |o--o{ EDITIONS : ""
  IMAGES |o--o{ EDITIONS : couverture
  EDITIONS ||--o{ COPIES : "possédée en"
  WORKS ||--o{ READING_RECORDS : ""
  EDITIONS |o--o{ READING_RECORDS : "édition lue"
  COPIES ||--o{ LOANS : ""
  BORROWERS ||--o{ LOANS : ""
  EDITIONS ||--o{ WISHLIST : ""
  SERIES ||--o{ SERIES_ENTRIES : tomes
  WORKS |o--o{ SERIES_ENTRIES : ""
  EDITIONS ||--o{ EDITION_COVERAGE : "intégrale"
  SERIES_ENTRIES ||--o{ EDITION_COVERAGE : ""
  SERIES ||--o{ SERIES_EXTERNAL_IDENTIFIERS : ""
  EXTERNAL_SOURCES ||--o{ SERIES_EXTERNAL_IDENTIFIERS : ""
  SERIES ||--o{ SERIES_SYNC_HISTORY : ""
  SERIES_ENTRIES ||--o{ SERIES_ENTRY_CHANGES : ""
  SERIES ||--o{ SYNC_CANDIDATES : ""
```

## 3. Écarts par rapport au §3.2 du cahier des charges

| Écart | Raison |
|---|---|
| `series_entries.edition_id` remplacé par `work_id` + table `edition_coverage` | Un tome peut être possédé sous n'importe quelle édition, et une intégrale couvre plusieurs tomes. Un lien vers une seule édition donnerait de faux manquants |
| `editions.volume_number` supprimé | Doublon de `series_entries.volume_number` ; faux dès qu'une œuvre est dans deux séries |
| `editions.publication_year` devient une colonne calculée | Ne peut plus contredire `publication_date` |
| `series_entries` : ajout de `volume_number_end`, `sort_order`, `detected_at`, `acknowledged_at` | Tomes doubles, ordre libre (§5.1), nouveautés à signaler (§11.2) |
| `wishlist` : ajout de `status`, `acquired_at`, `acquired_copy_id` | Historique après acquisition (§6). Table inutilisée : liste de souhaits abandonnée (A27) |
| Ajout de `series_entry_changes` | Historique des dates de sortie (§5.6), sans table prévue |
| Ajout de `sync_candidates` | Correspondances incertaines à valider (§5.5), sans table prévue |
| Ajout de `app_settings` | Fréquence, thème, identifiant de bibliothèque (§10.2) |
| Ajout de `search_documents` et `search_fts` | Recherche sans accents sur 10 000 éditions (§4.2, §12.3) |
| Ajout de `updated_at` là où il manque | Indispensable aux conflits de fusion (§10.4) |
| Prix en centimes + devise | Pas d'arrondi flottant |

`copies.availability_status` est conservé comme demandé, bien que déductible des prêts :
des triggers le maintiennent, l'application ne l'écrit jamais directement.

## 4. Migrations

### 0001_catalogue

```sql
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
```

### 0002_search

`search_documents` contient une ligne par édition, avec un texte déjà normalisé en
TypeScript (minuscules, sans accents, `œ`→`oe`, `æ`→`ae`). La clé entière `doc_id` est nécessaire
car le `rowid` d'une table à clé `TEXT` n'est pas stable après `VACUUM`.

```sql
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
```

### 0003_personal

```sql
CREATE TABLE reading_records (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE RESTRICT,
  edition_id TEXT REFERENCES editions(id) ON DELETE RESTRICT,
  rating REAL CHECK (rating IS NULL OR (rating BETWEEN 0 AND 5 AND rating * 2 = CAST(rating * 2 AS INTEGER))),
  comment TEXT,
  reading_status TEXT NOT NULL CHECK (reading_status IN ('TO_READ','READ')),
  reading_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (reading_status = 'READ' OR (rating IS NULL AND reading_date IS NULL))
) STRICT;
CREATE INDEX idx_reading_work ON reading_records(work_id, reading_date);
CREATE INDEX idx_reading_edition ON reading_records(edition_id);
CREATE UNIQUE INDEX uq_reading_to_read ON reading_records(work_id) WHERE reading_status = 'TO_READ';

-- Statut courant : "À lire" s'il existe une ligne TO_READ (relecture comprise), sinon "Lu".
-- Note courante : celle de la dernière lecture notée.
CREATE VIEW v_work_reading AS
SELECT w.id AS work_id,
  CASE WHEN EXISTS (SELECT 1 FROM reading_records r WHERE r.work_id = w.id AND r.reading_status = 'TO_READ') THEN 'TO_READ'
       WHEN EXISTS (SELECT 1 FROM reading_records r WHERE r.work_id = w.id AND r.reading_status = 'READ') THEN 'READ'
  END AS current_status,
  (SELECT r.rating FROM reading_records r WHERE r.work_id = w.id AND r.rating IS NOT NULL
   ORDER BY COALESCE(r.reading_date, r.created_at) DESC, r.created_at DESC LIMIT 1) AS current_rating
FROM works w;

CREATE TABLE borrowers (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  comment TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE loans (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  copy_id TEXT NOT NULL REFERENCES copies(id) ON DELETE RESTRICT,
  borrower_id TEXT NOT NULL REFERENCES borrowers(id) ON DELETE RESTRICT,
  loan_date TEXT NOT NULL,
  expected_return_date TEXT,
  actual_return_date TEXT,
  comment TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (expected_return_date IS NULL OR expected_return_date >= loan_date),
  CHECK (actual_return_date IS NULL OR actual_return_date >= loan_date)
) STRICT;
CREATE UNIQUE INDEX uq_loans_active_copy ON loans(copy_id) WHERE actual_return_date IS NULL;
CREATE INDEX idx_loans_copy ON loans(copy_id, loan_date);
CREATE INDEX idx_loans_borrower ON loans(borrower_id, actual_return_date);

CREATE TRIGGER trg_loans_ai AFTER INSERT ON loans BEGIN
  UPDATE copies SET availability_status =
    CASE WHEN EXISTS (SELECT 1 FROM loans WHERE copy_id = new.copy_id AND actual_return_date IS NULL)
         THEN 'LOANED' ELSE 'AVAILABLE' END
  WHERE id = new.copy_id;
END;
CREATE TRIGGER trg_loans_au AFTER UPDATE OF copy_id, actual_return_date ON loans BEGIN
  UPDATE copies SET availability_status =
    CASE WHEN EXISTS (SELECT 1 FROM loans l WHERE l.copy_id = copies.id AND l.actual_return_date IS NULL)
         THEN 'LOANED' ELSE 'AVAILABLE' END
  WHERE id IN (old.copy_id, new.copy_id);
END;
CREATE TRIGGER trg_loans_ad AFTER DELETE ON loans BEGIN
  UPDATE copies SET availability_status =
    CASE WHEN EXISTS (SELECT 1 FROM loans WHERE copy_id = old.copy_id AND actual_return_date IS NULL)
         THEN 'LOANED' ELSE 'AVAILABLE' END
  WHERE id = old.copy_id;
END;

CREATE TABLE wishlist (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  edition_id TEXT NOT NULL REFERENCES editions(id) ON DELETE RESTRICT,
  priority TEXT NOT NULL DEFAULT 'NORMAL' CHECK (priority IN ('LOW','NORMAL','HIGH')),
  comment TEXT,
  target_price_cents INTEGER CHECK (target_price_cents IS NULL OR target_price_cents >= 0),
  currency TEXT CHECK (currency IS NULL OR length(currency) = 3),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ACQUIRED','ABANDONED')),
  acquired_at TEXT,
  acquired_copy_id TEXT REFERENCES copies(id) ON DELETE SET NULL,
  added_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (target_price_cents IS NULL OR currency IS NOT NULL),
  CHECK ((status = 'ACQUIRED') = (acquired_at IS NOT NULL))
) STRICT;
CREATE UNIQUE INDEX uq_wishlist_active ON wishlist(edition_id) WHERE status = 'ACTIVE';
CREATE INDEX idx_wishlist_edition ON wishlist(edition_id);
CREATE INDEX idx_wishlist_copy ON wishlist(acquired_copy_id);
```

### 0004_tracking

```sql
CREATE TABLE series_external_identifiers (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  series_id TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES external_sources(id) ON DELETE RESTRICT,
  external_series_id TEXT NOT NULL,
  external_url TEXT,
  confidence REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  verified_at TEXT,                 -- NULL tant que l'utilisateur n'a pas validé
  updated_at TEXT NOT NULL,
  UNIQUE (series_id, source_id, external_series_id)
) STRICT;
CREATE INDEX idx_series_ext_lookup ON series_external_identifiers(source_id, external_series_id);

CREATE TABLE series_sync_history (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  series_id TEXT NOT NULL REFERENCES series(id) ON DELETE RESTRICT,
  source_id TEXT NOT NULL REFERENCES external_sources(id) ON DELETE RESTRICT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('RUNNING','SUCCESS','PARTIAL','FAILED')),
  new_entries_count INTEGER NOT NULL DEFAULT 0,
  updated_entries_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT
) STRICT;
CREATE INDEX idx_sync_history_series ON series_sync_history(series_id, started_at);
CREATE INDEX idx_sync_history_source ON series_sync_history(source_id);

CREATE TABLE series_entry_changes (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  series_entry_id TEXT NOT NULL REFERENCES series_entries(id) ON DELETE RESTRICT,
  field TEXT NOT NULL CHECK (field IN ('expected_publication_date','actual_publication_date','publication_status')),
  old_value TEXT,
  new_value TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('USER','SYNC','IMPORT')),
  source_id TEXT REFERENCES external_sources(id) ON DELETE SET NULL,
  changed_at TEXT NOT NULL
) STRICT;
CREATE INDEX idx_entry_changes ON series_entry_changes(series_entry_id, changed_at);

CREATE TABLE sync_candidates (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  series_id TEXT NOT NULL REFERENCES series(id) ON DELETE RESTRICT,
  source_id TEXT NOT NULL REFERENCES external_sources(id) ON DELETE RESTRICT,
  external_identifier TEXT NOT NULL,
  payload TEXT NOT NULL CHECK (json_valid(payload)),   -- notice normalisée
  matched_entry_id TEXT REFERENCES series_entries(id) ON DELETE SET NULL,
  confidence REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ACCEPTED','REJECTED')),
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  UNIQUE (series_id, source_id, external_identifier)   -- un rejet n'est pas reproposé
) STRICT;
CREATE INDEX idx_candidates_status ON sync_candidates(status);
CREATE INDEX idx_candidates_entry ON sync_candidates(matched_entry_id);
```

### 0005_series_image

Vignette de la série. Le nombre d'albums trouvé en ligne va dans `series.total_volumes`, créé dès la 0001.

```sql
ALTER TABLE series ADD COLUMN image_id TEXT REFERENCES images(id) ON DELETE SET NULL;
CREATE INDEX idx_series_image ON series(image_id);
```

### 0006_rating_series

Nombre d'albums corrigé à la main (jamais remplacé par une mise à jour), article de Wikipédia de la série, et
note du livre : `NULL` tant qu'il n'est pas noté, 0 étant une vraie note. Elle est indépendante des lectures :
`reading_records.rating` reste vide.

```sql
ALTER TABLE series ADD COLUMN total_is_manual INTEGER NOT NULL DEFAULT 0 CHECK (total_is_manual IN (0,1));
ALTER TABLE series ADD COLUMN wikipedia_url TEXT;
ALTER TABLE editions ADD COLUMN rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 0 AND 5);
```

### 0007_collections

Chaque œuvre à l'écran, donc chaque édition, appartient à une collection et une seule. La même œuvre dans deux
collections donne deux enregistrements indépendants. Les œuvres déjà saisies rejoignent « Mes BD », dont l'UUID est
fixe : il est identique sur tous les appareils. SQLite exige une valeur par défaut pour ajouter une colonne obligatoire ;
l'application, elle, indique toujours la collection. Les séries, auteurs et éditeurs restent communs.

```sql
CREATE TABLE collections (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
INSERT INTO collections (id, name, created_at, updated_at) VALUES
 ('00000000-0000-4000-8000-000000000101','Mes BD','2026-01-01T00:00:00.000Z','2026-01-01T00:00:00.000Z');
ALTER TABLE editions ADD COLUMN collection_id TEXT NOT NULL DEFAULT '00000000-0000-4000-8000-000000000101'
  REFERENCES collections(id) ON DELETE RESTRICT;
CREATE INDEX idx_editions_collection ON editions(collection_id);
```

### 0008_collection_order

Ordre des collections, choisi à la main. Au départ : l'ordre de création.

```sql
ALTER TABLE collections ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
UPDATE collections SET position =
  (SELECT count(*) FROM collections c WHERE (c.created_at, c.id) < (collections.created_at, collections.id));
```

### 0009_author_key

Tri par nom de famille. La clé ne peut pas être calculée en SQL : `fillAuthorKeys` la remplit au démarrage pour les
œuvres déjà enregistrées, puis `SearchIndexer` la tient à jour.

```sql
-- Nom de famille du premier auteur, puis le reste ; NULL : à calculer au prochain démarrage.
ALTER TABLE search_documents ADD COLUMN author_key TEXT;
```

### 0010_sync

Date de synchronisation (issue nº 12). Une œuvre dont l'ISBN change redevient « jamais synchronisée ».

```sql
-- Dernière mise à jour depuis internet où toutes les sources ont répondu ; NULL : jamais.
ALTER TABLE editions ADD COLUMN last_synced_at TEXT;
-- 1 : lors du dernier essai, une source n'a pas répondu.
ALTER TABLE editions ADD COLUMN sync_failed INTEGER NOT NULL DEFAULT 0 CHECK (sync_failed IN (0, 1));
ALTER TABLE series ADD COLUMN last_synced_at TEXT;
```

## 5. Règles de suppression

`RESTRICT` par défaut : SQLite refuse, le service calcule l'impact, l'affiche, puis
supprime explicitement dans une transaction après confirmation.

| Suppression | Comportement |
|---|---|
| Œuvre | Bloquée si éditions ou lectures. Le tome de série reste connu (`SET NULL`) |
| Édition | Bloquée si exemplaires, souhaits ou lectures |
| Exemplaire | Bloquée si prêts, même rendus |
| Série | Bloquée si tomes ou historique. Les œuvres ne sont jamais supprimées avec elle |
| Collection | Bloquée si elle contient une œuvre, ou s'il n'en reste pas d'autre |
| Emprunteur | Bloquée s'il a des prêts : proposer la désactivation |
| Auteur, éditeur | Bloquée si utilisé |
| Image | `cover_image_id` passe à NULL ; fichier supprimé après le commit |

`CASCADE` est réservé aux lignes sans donnée personnelle, inutiles sans leur parent :
`work_authors`, `edition_coverage`, `search_documents`, `series_external_identifiers`.

## 6. Règles métier non exprimables en SQL

- **Statut `PUBLISHED`** : posé par l'utilisateur ou une source, jamais parce que la date
  prévue est dépassée. Dans ce cas l'interface affiche « à confirmer ».
- **`DISCONTINUED`** : interprété comme « publication abandonnée », donc jamais manquant.
  Un tome épuisé reste `PUBLISHED`.
- **Hors-séries** : comptés à part (`missing_special_count`).
- **Œuvre intégrale** : une intégrale est sa propre œuvre, dont l'édition couvre des tomes
  via `edition_coverage`. La lire ne marque pas les tomes comme lus.
- **Tome souhaité sans édition connue** : le service crée une œuvre et une édition minimales.
  Elles n'apparaissent pas dans la collection, qui se limite aux éditions ayant un exemplaire.
- **Nom d'une collection** : unique, à la casse et aux accents près. Contrôlé par le service.
- **Emprunteur désactivé** : interdit tant qu'il a un prêt actif.
- **Index de recherche** : mis à jour par `SearchIndexer` dans la même transaction que la
  donnée, y compris quand un auteur, un éditeur ou une série est renommé.

## 7. Mécanisme de migration

- Version dans `PRAGMA user_version` ; une migration = un fichier TypeScript numéroté.
- Chaque migration s'exécute dans une transaction, version comprise : tout ou rien.
- Avant toute migration d'une base non vide : copie par `backupDatabaseAsync`.
- Après : `PRAGMA foreign_key_check` et `PRAGMA quick_check`. En cas d'échec, retour à la copie.
- Une migration publiée n'est jamais modifiée ; on en ajoute une nouvelle.
- Base plus récente que l'application : ouverture refusée avec un message explicite.
- `search_documents` est reconstructible et exclu des sauvegardes.

## 8. Validation effectuée en phase 0

Les quatre premiers blocs SQL de ce document ont été extraits puis exécutés avec Node 24
(SQLite 3.54.1) : contraintes, triggers, vues, règles de suppression et intégrité FTS
sont conformes. Mesures sur 10 000 éditions et 501 séries, **sur le serveur de
développement et non sur un téléphone** :

| Requête | Durée |
|---|---|
| Recherche par préfixe, 50 résultats | < 3 ms |
| Recherche par ISBN | < 0,1 ms |
| Page de collection à l'offset 5 000 | environ 5 ms |
| Progression de toutes les séries | environ 40 ms |

La mesure sur appareil réel est prévue en phase 2. Les clés étrangères `source_id` sans
index sont volontaires : les sources sont désactivées, jamais supprimées.
