import type { ImageRef } from '@/types/catalog';
import type { StoredImage } from '@/types/image';

import { first, type SqlDriver } from '../driver';
import type { Tx } from '../transaction';

export interface ImageRepository {
  insert(tx: Tx, image: StoredImage): Promise<void>;
  delete(tx: Tx, id: string): Promise<void>;
  coverOf(tx: Tx, editionId: string): Promise<ImageRef | null>;
  listRecent(limit: number): Promise<StoredImage[]>;
  listPaths(): Promise<string[]>;
}

const COLUMNS = `id, file_name AS fileName, relative_path AS relativePath, mime_type AS mimeType,
  width, height, file_size AS fileSize, image_type AS imageType, created_at AS createdAt`;

export function createImageRepository(db: SqlDriver): ImageRepository {
  return {
    async insert(tx, i) {
      await tx.run(
        `INSERT INTO images (id, file_name, relative_path, mime_type, width, height, file_size,
           image_type, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [i.id, i.fileName, i.relativePath, i.mimeType, i.width, i.height, i.fileSize, i.imageType, i.createdAt, i.createdAt],
      );
    },
    async delete(tx, id) {
      await tx.run('DELETE FROM images WHERE id = ?', [id]);
    },
    coverOf: (tx, editionId) =>
      first<ImageRef>(
        tx,
        `SELECT i.id, i.relative_path AS relativePath FROM editions e JOIN images i ON i.id = e.cover_image_id
         WHERE e.id = ?`,
        [editionId],
      ),
    listRecent: (limit) =>
      db.all<StoredImage>(`SELECT ${COLUMNS} FROM images ORDER BY created_at DESC, id LIMIT ?`, [limit]),
    listPaths: async () =>
      (await db.all<{ p: string }>('SELECT relative_path AS p FROM images')).map((row) => row.p),
  };
}
