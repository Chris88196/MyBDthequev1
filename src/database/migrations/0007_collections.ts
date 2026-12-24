import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0007: Migration = {
  version: 7,
  name: 'collections',
  sql: `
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
`,
};
