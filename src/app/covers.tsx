import { useCallback, type ComponentProps } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { searchCovers, type CoverReport } from '@/features/catalog/services/coverSearch';
import { BatchScreen } from '@/features/catalog/ui/BatchScreen';

const LABELS: Record<CoverReport['outcome'], string> = {
  found: 'Couverture ajoutée',
  none: 'Aucune couverture trouvée',
  noIsbn: 'Pas d’ISBN : recherche impossible',
  failed: 'Échec',
};

/** Cherche les couvertures manquantes dès l'ouverture. */
export default function CoversScreen() {
  const { catalog, lookup } = useContainer();
  const run = useCallback<ComponentProps<typeof BatchScreen<CoverReport>>['run']>(
    async (onTotal, onReport, isStopped) => {
      const books = await catalog.listWithoutCover();
      onTotal(books.length);
      await searchCovers(books, { findCover: lookup.findCover, addCover: catalog.addCover }, onReport, isStopped);
    },
    [catalog, lookup],
  );
  return (
    <BatchScreen
      run={run}
      emptyText="Toutes vos œuvres ont une couverture."
      summary={(reports) => {
        const found = reports.filter(({ outcome }) => outcome === 'found').length;
        return `${found} couverture${found > 1 ? 's' : ''} ajoutée${found > 1 ? 's' : ''}`;
      }}
      describe={({ outcome, detail }) => ({
        text: detail ? `${LABELS[outcome]} : ${detail}` : LABELS[outcome],
        tone: outcome === 'failed' ? 'danger' : outcome === 'found' ? 'default' : 'muted',
      })}
    />
  );
}
