import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0004: Migration = {
  version: 4,
  name: 'tracking',
  sql: `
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
`,
};
