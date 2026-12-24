import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0006: Migration = {
  version: 6,
  name: 'rating_series',
  sql: `
ALTER TABLE series ADD COLUMN total_is_manual INTEGER NOT NULL DEFAULT 0 CHECK (total_is_manual IN (0,1));
ALTER TABLE series ADD COLUMN wikipedia_url TEXT;
ALTER TABLE editions ADD COLUMN rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 0 AND 5);
`,
};
