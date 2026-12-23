export type SqlValue = string | number | null;

/** Contrat minimal, implémenté par expo-sqlite dans l'application et node:sqlite dans les tests. */
export interface SqlDriver {
  /** Exécute un script sans paramètre (plusieurs instructions possibles). */
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  close(): Promise<void>;
}

export async function first<T>(db: Pick<SqlDriver, 'all'>, sql: string, params?: SqlValue[]): Promise<T | null> {
  return (await db.all<T>(sql, params))[0] ?? null;
}
