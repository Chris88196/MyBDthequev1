import type { SqlDriver } from './driver';
import { migrations } from './migrations';
import { migrate, type MigrateOptions } from './migrator';

export async function initializeDatabase(db: SqlDriver, options?: MigrateOptions) {
  await db.exec('PRAGMA journal_mode = WAL');
  await db.exec('PRAGMA foreign_keys = ON');
  return migrate(db, migrations, options);
}
