import type { AppSettings } from '@/database/repositories/settingsRepository';

export interface Rhythm {
  /** Œuvres ou séries traitées en même temps. */
  parallel: number;
  /** Multiplie le temps entre deux demandes à une même source. */
  factor: number;
}

/**
 * Mesuré le 25 décembre 2026 : la BnF met 2 à 4 s à répondre, parfois plus de 10. Trois œuvres à la fois
 * prennent 1,6 s chacune, contre 5,4 s une par une.
 */
export const RHYTHMS: Record<AppSettings['syncRhythm'], Rhythm> = {
  gentle: { parallel: 1, factor: 2 },
  normal: { parallel: 2, factor: 1 },
  fast: { parallel: 3, factor: 0.5 },
};
