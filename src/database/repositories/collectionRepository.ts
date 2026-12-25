import type { Collection } from '@/types/catalog';
import { normalizeText } from '@/utils/text';

import type { SqlDriver } from '../driver';
import type { Tx } from '../transaction';

export interface CollectionRepository {
  /** Toutes les collections, dans l'ordre choisi. */
  list(): Promise<Collection[]>;
  insert(tx: Tx, name: string): Promise<string>;
  rename(tx: Tx, id: string, name: string): Promise<void>;
  /** Range les collections dans cet ordre ; celles qui n'y sont pas restent à la fin. */
  reorder(tx: Tx, ids: string[]): Promise<void>;
  delete(tx: Tx, id: string): Promise<void>;
}

const LIST = `SELECT k.id, k.name, (SELECT count(*) FROM editions e WHERE e.collection_id = k.id) AS books
  FROM collections k ORDER BY k.position, k.created_at, k.id`;

export function createCollectionRepository(db: SqlDriver, newId: () => string, now: () => string): CollectionRepository {
  /** Deux collections de même nom seraient impossibles à distinguer. */
  async function checkName(tx: Tx, name: string, id: string | null) {
    const key = normalizeText(name);
    const same = (await tx.all<Collection>(LIST)).find((other) => other.id !== id && normalizeText(other.name) === key);
    if (same) throw new Error(`Une collection s’appelle déjà « ${same.name} ».`);
  }

  return {
    list: () => db.all<Collection>(LIST),
    async insert(tx, name) {
      await checkName(tx, name, null);
      const [id, at] = [newId(), now()];
      await tx.run(
        `INSERT INTO collections (id, name, position, created_at, updated_at)
         VALUES (?, ?, (SELECT COALESCE(max(position), 0) + 1 FROM collections), ?, ?)`,
        [id, name, at, at],
      );
      return id;
    },
    async rename(tx, id, name) {
      await checkName(tx, name, id);
      const { changes } = await tx.run('UPDATE collections SET name = ?, updated_at = ? WHERE id = ?', [name, now(), id]);
      if (!changes) throw new Error('Cette collection n’existe plus.');
    },
    async reorder(tx, ids) {
      const known = (await tx.all<Collection>(LIST)).map((collection) => collection.id);
      const wanted = ids.filter((id) => known.includes(id));
      for (const [position, id] of [...wanted, ...known.filter((other) => !wanted.includes(other))].entries()) {
        await tx.run('UPDATE collections SET position = ? WHERE id = ? AND position <> ?', [position, id, position]);
      }
    },
    async delete(tx, id) {
      const all = await tx.all<Collection>(LIST);
      if (all.find((collection) => collection.id === id)?.books) throw new Error('Cette collection contient encore des œuvres.');
      if (all.length < 2) throw new Error('Il faut garder au moins une collection.');
      await tx.run('DELETE FROM collections WHERE id = ?', [id]);
    },
  };
}
