import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0003: Migration = {
  version: 3,
  name: 'personal',
  sql: `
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
`,
};
