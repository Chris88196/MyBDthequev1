import type { BookInput } from '@/types/catalog';

/** Fiche trouvée en ligne ; `coverUrls` est classé par préférence. */
export type FoundBook = Omit<BookInput, 'isbn' | 'collectionId'> & { coverUrls: string[] };

/** Proposition d'une recherche par titre ou auteur. L'ISBN sert ensuite à charger la fiche complète. */
export interface Candidate extends Omit<FoundBook, 'summary'> {
  /** Sur treize chiffres. */
  isbn: string;
  /** Tout ce qui peut répondre à la recherche : titres, série, auteurs, tome. */
  searchable: string;
}

export interface LookupResult {
  book: Omit<FoundBook, 'coverUrls'>;
  /** Couverture téléchargée dans un fichier temporaire. */
  coverUri: string | null;
}
