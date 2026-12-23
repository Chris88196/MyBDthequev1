export interface BookInput {
  title: string;
  series: string | null;
  /** Numéro du tome dans la série ; null pour un hors-série. */
  volume: number | null;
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

export interface UncoveredBook {
  id: string;
  title: string;
  isbn: string | null;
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
  series: string | null;
  volume: number | null;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  cover: ImageRef | null;
}

export interface SeriesSummary {
  id: string;
  name: string;
  /** Nombre de livres possédés, hors-séries compris. */
  books: number;
  /** Tomes possédés, dans l'ordre et sans doublon. */
  volumes: number[];
  /** Nombre d'albums parus, trouvé en ligne ; null s'il est inconnu. */
  total: number | null;
  /** Vignette propre à la série, trouvée en ligne ou choisie à la main. */
  picture: ImageRef | null;
  /** Image à afficher : la vignette, à défaut la couverture du premier livre possédé qui en a une. */
  cover: ImageRef | null;
}
