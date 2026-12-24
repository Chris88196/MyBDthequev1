import type { CollectionRepository } from '@/database/repositories/collectionRepository';
import type { TransactionRunner, Tx } from '@/database/transaction';

interface Dependencies {
  repository: CollectionRepository;
  transactions: TransactionRunner;
  onChange: () => void;
}

export function createCollectionService({ repository, transactions, onChange }: Dependencies) {
  async function write<T>(task: (tx: Tx) => Promise<T>): Promise<T> {
    const result = await transactions.run(task);
    onChange();
    return result;
  }
  return {
    list: repository.list,
    create: (name: string) => write((tx) => repository.insert(tx, name)),
    rename: (id: string, name: string) => write((tx) => repository.rename(tx, id, name)),
    move: (id: string, step: -1 | 1) => write((tx) => repository.move(tx, id, step)),
    /** Refusé tant qu'elle contient une œuvre, ou s'il n'en reste pas d'autre. */
    delete: (id: string) => write((tx) => repository.delete(tx, id)),
  };
}
