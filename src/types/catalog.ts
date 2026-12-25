export interface Collection {
  id: string;
  name: string;
  /** Nombre d'œuvres. */
  books: number;
}

export interface BookInput {
  collectionId: string;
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

/** Œuvre sans sa collection ni sa couverture : ce que contient un fichier exporté. */
export interface StoredWork extends Omit<BookInput, 'collectionId'> {
  rating: number | null;
}

export interface ImageRef {
  id: string;
  relativePath: string;
}

export interface Book extends BookInput {
  id: string;
  /** Nom de sa collection. */
  collection: string;
  /** Étoiles, de 0 à 5 ; null si le livre n'est pas noté. */
  rating: number | null;
  cover: ImageRef | null;
  /** Dernière mise à jour depuis internet où toutes les sources ont répondu ; null : jamais. */
  lastSyncedAt: string | null;
  /** Au dernier essai, une source n'a pas répondu. */
  syncFailed: boolean;
}

export type CoverChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; uri: string };

export interface KnownBook {
  id: string;
  title: string;
  collectionId: string;
  collection: string;
}

export interface CollectionQuery {
  collectionId: string;
  /** Mots cherchés dans le titre, l'auteur, l'éditeur et l'ISBN ; vide pour tout afficher. */
  search: string;
  sort: 'TITLE' | 'SERIES' | 'AUTHOR' | 'YEAR' | 'RATING' | 'ADDED_AT';
  /** Ordre inverse ; ce qui n'a pas de série, d'auteur ou d'année reste à la fin. */
  reversed: boolean;
  /** Réunit les œuvres d'une même série, sauf pendant une recherche. */
  collapsed: boolean;
}

/** Suite d'éléments de la liste qui commencent par la même lettre, ou ont la même année ou la même note. */
export interface ListSection {
  /** « A », « # », « 2006 », « 4 ★ »… ; vide si la liste n'est pas découpée. */
  label: string;
  count: number;
}

export interface CollectionItem {
  id: string;
  /** Série réunie : nombre de ses œuvres, `id` et `title` étant ceux de la série. null pour une œuvre. */
  grouped: number | null;
  title: string;
  series: string | null;
  volume: number | null;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  rating: number | null;
  cover: ImageRef | null;
}

export interface SeriesSummary {
  id: string;
  name: string;
  /** Nombre de livres possédés, hors-séries compris. */
  books: number;
  /** Tomes possédés, dans l'ordre et sans doublon. */
  volumes: number[];
  /** Nombre d'albums parus, trouvé en ligne ou corrigé à la main ; null s'il est inconnu. */
  total: number | null;
  totalIsManual: boolean;
  /** Article de la série ; null si aucune mise à jour ne l'a trouvé. */
  wikipediaUrl: string | null;
  /** Vignette propre à la série, trouvée en ligne ou choisie à la main. */
  picture: ImageRef | null;
  /** Image à afficher : la vignette, à défaut la couverture du premier livre possédé qui en a une. */
  cover: ImageRef | null;
}
