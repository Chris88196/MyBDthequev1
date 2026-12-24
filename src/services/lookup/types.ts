import type { BookInput } from '@/types/catalog';

/** Fiche trouvée en ligne ; `coverUrls` est classé par préférence. */
export type FoundBook = Omit<BookInput, 'isbn' | 'collectionId'> & { coverUrls: string[] };

export interface LookupResult {
  book: Omit<FoundBook, 'coverUrls'>;
  /** Couverture téléchargée dans un fichier temporaire. */
  coverUri: string | null;
}
