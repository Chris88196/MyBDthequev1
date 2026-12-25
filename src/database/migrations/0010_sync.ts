import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0010: Migration = {
  version: 10,
  name: 'sync',
  sql: `
-- Dernière mise à jour depuis internet où toutes les sources ont répondu ; NULL : jamais.
ALTER TABLE editions ADD COLUMN last_synced_at TEXT;
-- 1 : lors du dernier essai, une source n'a pas répondu.
ALTER TABLE editions ADD COLUMN sync_failed INTEGER NOT NULL DEFAULT 0 CHECK (sync_failed IN (0, 1));
ALTER TABLE series ADD COLUMN last_synced_at TEXT;
`,
};
