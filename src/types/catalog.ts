export interface BookInput {
  title: string;
  authors: string[];
  publisher: string | null;
  year: number | null;
  isbn: string | null;
  summary: string | null;
}

export interface ImageRef {
  id: string;
  relativePath: string;
}

export interface Book extends BookInput {
  id: string;
  cover: ImageRef | null;
}

export type CoverChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; uri: string };

export interface CollectionQuery {
  /** Mots cherchés dans le titre, l'auteur, l'éditeur et l'ISBN ; vide pour tout afficher. */
  search: string;
  sort: 'TITLE' | 'AUTHOR' | 'YEAR' | 'ADDED_AT';
}

export interface CollectionItem {
  id: string;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  cover: ImageRef | null;
}
