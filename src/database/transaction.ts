import type { SqlDriver } from './driver';

declare const inTransaction: unique symbol;
/** Preuve qu'une transaction est ouverte : exigée par toutes les méthodes d'écriture. */
export type Tx = Pick<SqlDriver, 'run' | 'all'> & { readonly [inTransaction]: true };

export interface TransactionRunner {
  /** Exécute `task` dans une transaction. Ne pas imbriquer : transmettre `tx`. */
  run<T>(task: (tx: Tx) => Promise<T>): Promise<T>;
}

/** Une seule connexion : les transactions sont mises en file pour ne jamais s'entremêler. */
export function createTransactionRunner(driver: SqlDriver): TransactionRunner {
  let queue: Promise<unknown> = Promise.resolve();
  const execute = async <T>(task: (tx: Tx) => Promise<T>): Promise<T> => {
    await driver.exec('BEGIN IMMEDIATE');
    try {
      const result = await task(driver as unknown as Tx);
      await driver.exec('COMMIT');
      return result;
    } catch (error) {
      // SQLite annule parfois lui-même la transaction : l'erreur d'origine prime.
      await driver.exec('ROLLBACK').catch(() => undefined);
      throw error;
    }
  };
  return {
    run(task) {
      const result = queue.then(() => execute(task));
      queue = result.catch(() => undefined);
      return result;
    },
  };
}
