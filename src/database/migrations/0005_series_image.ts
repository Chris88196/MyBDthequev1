import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0005: Migration = {
  version: 5,
  name: 'series_image',
  sql: `
ALTER TABLE series ADD COLUMN image_id TEXT REFERENCES images(id) ON DELETE SET NULL;
CREATE INDEX idx_series_image ON series(image_id);
`,
};
