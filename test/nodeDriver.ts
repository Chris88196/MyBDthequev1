import { DatabaseSync } from 'node:sqlite';

import type { SqlDriver } from '@/database/driver';

/** Vrai SQLite (avec FTS5 à partir de Node 24), derrière le même contrat que l'application. */
export function openNodeDriver(path = ':memory:'): SqlDriver {
  const db = new DatabaseSync(path);
  return {
    exec: async (sql) => db.exec(sql),
    run: async (sql, params = []) => ({ changes: Number(db.prepare(sql).run(...params).changes) }),
    all: async <T>(sql: string, params: (string | number | null)[] = []) =>
      db.prepare(sql).all(...params).map((row) => ({ ...row })) as T[],
    close: async () => db.close(),
  };
}
