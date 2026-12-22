import { openDatabaseAsync } from 'expo-sqlite';

import type { SqlDriver } from './driver';

export async function openExpoDriver(fileName: string, directory: string): Promise<SqlDriver> {
  const db = await openDatabaseAsync(fileName, {}, directory);
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => ({ changes: (await db.runAsync(sql, params)).changes }),
    all: <T>(sql: string, params: (string | number | null)[] = []) => db.getAllAsync<T>(sql, params),
    close: () => db.closeAsync(),
  };
}
