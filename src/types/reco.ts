import type { SearchResult } from '@/services/lookup/textSearch';

/** Œuvre conseillée, telle que l'IA l'a écrite. */
export interface Proposal {
  title: string;
  series: string | null;
  authors: string[];
  reason: string;
}

/**
 * Ce que les catalogues disent d'une proposition. `other` : la série existe, mais pas son premier tome avec un ISBN.
 * `none` : rien, l'œuvre est peut-être inventée. `unreachable` : un catalogue n'a pas répondu, on ne peut pas conclure.
 */
export type ProposalCheck = { kind: 'found'; book: SearchResult } | { kind: 'other' | 'none' | 'unreachable' };

export interface Recommendation extends Proposal {
  /** null tant que les catalogues n'ont pas été interrogés. */
  check: ProposalCheck | null;
}

/** Dernières propositions d'une collection, gardées si Android ferme l'application. */
export interface SavedReco {
  pitch: string;
  recommendations: Recommendation[];
  /** Propositions retirées parce que la collection les contient déjà. */
  removed: number;
}
