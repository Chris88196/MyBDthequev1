import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0008: Migration = {
  version: 8,
  name: 'collection_order',
  sql: `
ALTER TABLE collections ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
UPDATE collections SET position =
  (SELECT count(*) FROM collections c WHERE (c.created_at, c.id) < (collections.created_at, collections.id));
`,
};
