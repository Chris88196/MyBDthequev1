import type { SeriesFacts } from '@/services/lookup/seriesLookup';
import type { SeriesSummary } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

export interface SeriesReport {
  id: string;
  title: string;
  /** Nombre d'albums trouvé, ou corrigé à la main ; null si aucune source ne le connaît. */
  total: number | null;
  manual: boolean;
  picture: 'added' | 'kept' | 'none';
  /** Cause d'un échec. */
  error?: string;
}

interface Dependencies {
  findSeries: (name: string, needsPicture: boolean) => Promise<SeriesFacts>;
  saveFacts: (id: string, facts: { total: number | null; wikipediaUrl: string | null }) => Promise<void>;
  addPicture: (id: string, uri: string) => Promise<void>;
}

/** Met à jour les séries une par une, pour ménager les sources. L'échec d'une série n'arrête pas les suivantes. */
export async function updateSeries(
  list: SeriesSummary[],
  { findSeries, saveFacts, addPicture }: Dependencies,
  onReport: (report: SeriesReport) => void,
  isStopped: () => boolean,
): Promise<void> {
  for (const { id, name, picture, total: known, totalIsManual: manual } of list) {
    if (isStopped()) return;
    const report: SeriesReport = { id, title: name, total: manual ? known : null, manual, picture: picture ? 'kept' : 'none' };
    try {
      const facts = await findSeries(name, !picture);
      // Un minimum ne fait jamais baisser un nombre déjà connu.
      const total = facts.total && facts.atLeast ? Math.max(facts.total, known ?? 0) : facts.total;
      if (total || facts.wikipediaUrl) await saveFacts(id, { total, wikipediaUrl: facts.wikipediaUrl });
      if (!manual) report.total = total;
      if (facts.pictureUri) {
        await addPicture(id, facts.pictureUri);
        report.picture = 'added';
      }
    } catch (cause) {
      report.error = errorMessage(cause);
    }
    onReport(report);
  }
}
