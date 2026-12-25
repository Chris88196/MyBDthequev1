import type { Migration } from './types';

// Migration publiée : ne jamais modifier. Doit rester identique à DATABASE.md.
export const migration0009: Migration = {
  version: 9,
  name: 'author_key',
  sql: `
-- Nom de famille du premier auteur, puis le reste ; NULL : à calculer au prochain démarrage.
ALTER TABLE search_documents ADD COLUMN author_key TEXT;
`,
};
