import { first, type SqlDriver } from './driver';
import type { Migration } from './migrations';

export class DatabaseTooRecentError extends Error {
  constructor(found: number, supported: number) {
    super(
      `La base (version ${found}) a été créée par une application plus récente ` +
        `(version gérée : ${supported}). Mettez l'application à jour.`,
    );
    this.name = 'DatabaseTooRecentError';
  }
}

export class MigrationError extends Error {
  constructor(migration: Migration, cause: unknown) {
    super(
      `Migration ${migration.version} (${migration.name}) impossible : ` +
        (cause instanceof Error ? cause.message : String(cause)),
    );
    this.name = 'MigrationError';
  }
}

export async function getSchemaVersion(db: SqlDriver): Promise<number> {
  return (await first<{ user_version: number }>(db, 'PRAGMA user_version'))?.user_version ?? 0;
}

export async function checkIntegrity(db: SqlDriver): Promise<string[]> {
  const problems: string[] = [];
  for (const row of await db.all<{ quick_check: string }>('PRAGMA quick_check')) {
    if (row.quick_check !== 'ok') problems.push(row.quick_check);
  }
  for (const row of await db.all<{ table: string; parent: string }>('PRAGMA foreign_key_check')) {
    problems.push(`Relation cassée : ${row.table} vers ${row.parent}`);
  }
  return problems;
}

export interface MigrateOptions {
  /** Appelé avant de migrer une base contenant déjà des données. */
  backup?: (fromVersion: number) => Promise<void>;
}

/** Chaque migration est contrôlée puis validée, version comprise, ou entièrement annulée. */
export async function migrate(
  db: SqlDriver,
  migrations: readonly Migration[],
  options: MigrateOptions = {},
): Promise<{ from: number; to: number }> {
  const from = await getSchemaVersion(db);
  const latest = migrations.at(-1)?.version ?? 0;
  if (from > latest) throw new DatabaseTooRecentError(from, latest);

  const pending = migrations.filter((m) => m.version > from);
  if (pending.length > 0) {
    if (from > 0) await options.backup?.(from);
    // Sans effet dans une transaction : à désactiver avant, pour pouvoir reconstruire des tables.
    await db.exec('PRAGMA foreign_keys = OFF');
    try {
      for (const migration of pending) await apply(db, migration);
    } finally {
      await db.exec('PRAGMA foreign_keys = ON');
    }
  }
  return { from, to: latest };
}

async function apply(db: SqlDriver, migration: Migration) {
  await db.exec('BEGIN IMMEDIATE');
  try {
    await db.exec(migration.sql);
    const problems = await checkIntegrity(db);
    if (problems.length > 0) throw new Error(problems.join(' ; '));
    await db.exec(`PRAGMA user_version = ${migration.version}`);
    await db.exec('COMMIT');
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => undefined);
    throw new MigrationError(migration, error);
  }
}
