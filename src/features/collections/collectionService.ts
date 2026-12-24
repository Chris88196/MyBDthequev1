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
    get: async (id: string) => (await repository.list()).find((collection) => collection.id === id) ?? null,
    create: (name: string) => write((tx) => repository.insert(tx, name)),
    rename: (id: string, name: string) => write((tx) => repository.rename(tx, id, name)),
    /** Refusé tant qu'elle contient une œuvre, ou s'il n'en reste pas d'autre. */
    delete: (id: string) => write((tx) => repository.delete(tx, id)),
  };
}
