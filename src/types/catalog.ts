export const WORK_TYPES = ['BD', 'MANGA', 'NOVEL', 'BOOK', 'OTHER'] as const;
export const EDITION_TYPES = ['ORIGINAL', 'REISSUE', 'OMNIBUS', 'COLLECTOR', 'POCKET', 'OTHER'] as const;
export const AUTHOR_ROLES = ['WRITER', 'ARTIST', 'ILLUSTRATOR', 'TRANSLATOR', 'AUTHOR', 'OTHER'] as const;
export const CONDITIONS = ['NEW', 'VERY_GOOD', 'GOOD', 'FAIR', 'POOR'] as const;

export type WorkType = (typeof WORK_TYPES)[number];
export type EditionType = (typeof EDITION_TYPES)[number];
export type AuthorRole = (typeof AUTHOR_ROLES)[number];
export type Condition = (typeof CONDITIONS)[number];

export interface WorkInput {
  title: string;
  originalTitle: string | null;
  workType: WorkType;
  description: string | null;
  genre: string | null;
  language: string | null;
  authors: { name: string; role: AuthorRole }[];
}

export interface EditionInput {
  /** Reprend le titre de l'œuvre s'il est vide. */
  title: string | null;
  isbn: string | null;
  publisher: string | null;
  /** AAAA, AAAA-MM ou AAAA-MM-JJ */
  publicationDate: string | null;
  editionType: EditionType;
  pageCount: number | null;
  format: string | null;
  language: string | null;
}

export interface CopyInput {
  acquisitionDate: string | null;
  purchasePriceCents: number | null;
  condition: Condition | null;
  location: string | null;
  comment: string | null;
}

export interface Copy extends CopyInput {
  id: string;
  editionId: string;
  availability: 'AVAILABLE' | 'LOANED';
}

export interface ImageRef {
  id: string;
  relativePath: string;
}

export interface EditionDetails {
  id: string;
  workId: string;
  work: WorkInput;
  edition: EditionInput & { title: string };
  cover: ImageRef | null;
  copies: Copy[];
  otherEditions: { id: string; title: string; publisher: string | null; year: number | null; copyCount: number }[];
}

export type CoverChange = { kind: 'keep' } | { kind: 'remove' } | { kind: 'replace'; uri: string };

export interface DeletionImpact {
  copies: number;
  /** L'œuvre disparaît avec sa dernière édition. */
  deletesWork: boolean;
  /** Données personnelles qui interdisent la suppression. */
  blockers: { loans: number; readings: number; wishes: number };
}

export interface CollectionQuery {
  ownership: 'OWNED' | 'ALL';
  sort: 'TITLE' | 'ADDED_AT' | 'YEAR';
}

export interface CollectionItem {
  editionId: string;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  copyCount: number;
  cover: ImageRef | null;
}
