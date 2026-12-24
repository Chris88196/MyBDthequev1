import { useCallback, type ComponentProps } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { updateSeries, type SeriesReport } from '@/features/catalog/services/seriesUpdate';
import { BatchScreen } from '@/features/catalog/ui/BatchScreen';

const PICTURES: Record<SeriesReport['picture'], string> = {
  added: 'vignette ajoutée',
  kept: 'vignette gardée',
  none: 'aucune vignette trouvée',
};

/** Cherche la vignette et le nombre d'albums de chaque série dès l'ouverture. */
export default function SeriesUpdateScreen() {
  const { catalog, seriesLookup } = useContainer();
  const run = useCallback<ComponentProps<typeof BatchScreen<SeriesReport>>['run']>(
    async (onTotal, onReport, isStopped) => {
      const series = await catalog.listSeries();
      onTotal(series.length);
      await updateSeries(
        series,
        { findSeries: seriesLookup, saveFacts: catalog.setSeriesFacts, addPicture: catalog.addSeriesPicture },
        onReport,
        isStopped,
      );
    },
    [catalog, seriesLookup],
  );
  return (
    <BatchScreen
      run={run}
      emptyText="Vous n’avez encore aucune série."
      summary={(reports) => {
        const known = reports.filter(({ total }) => total !== null).length;
        return `nombre d’albums trouvé pour ${known}`;
      }}
      describe={({ total, manual, picture, error }) => {
        const count = total === null ? 'Nombre d’albums inconnu' : `${total} album${total > 1 ? 's' : ''}${manual ? ' (corrigé à la main)' : ''}`;
        const text = `${count}, ${PICTURES[picture]}`;
        return error
          ? { text: total === null ? `Échec : ${error}` : `${text}. Échec : ${error}`, tone: 'danger' }
          : { text, tone: total === null ? 'muted' : 'default' };
      }}
    />
  );
}
