import type { TransferFormat } from './format';

/** « Mes BD 2026-12-25.csv », sans les caractères interdits dans un nom de fichier. */
export function exportFileName(collection: string, format: TransferFormat, date: Date): string {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  const name = collection.replace(/[\\/:*?"<>|%#\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+/, '').trim();
  return `${name || 'Collection'} ${day}.${format}`;
}
