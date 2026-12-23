import type { SeriesFacts } from '@/services/lookup/seriesLookup';
import type { SeriesSummary } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

export interface SeriesReport {
  id: string;
  title: string;
  /** Nombre d'albums trouvé ; null si aucune source ne le connaît. */
  total: number | null;
  picture: 'added' | 'kept' | 'none';
  /** Cause d'un échec. */
  error?: string;
}

interface Dependencies {
  findSeries: (name: string, needsPicture: boolean) => Promise<SeriesFacts>;
  setTotal: (id: string, total: number) => Promise<void>;
  addPicture: (id: string, uri: string) => Promise<void>;
}

/** Met à jour les séries une par une, pour ménager les sources. L'échec d'une série n'arrête pas les suivantes. */
export async function updateSeries(
  list: SeriesSummary[],
  { findSeries, setTotal, addPicture }: Dependencies,
  onReport: (report: SeriesReport) => void,
  isStopped: () => boolean,
): Promise<void> {
  for (const { id, name, picture, total: known } of list) {
    if (isStopped()) return;
    const report: SeriesReport = { id, title: name, total: null, picture: picture ? 'kept' : 'none' };
    try {
      const facts = await findSeries(name, !picture);
      if (facts.total) {
        // Un minimum ne fait jamais baisser un nombre déjà connu.
        report.total = facts.atLeast ? Math.max(facts.total, known ?? 0) : facts.total;
        await setTotal(id, report.total);
      }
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
