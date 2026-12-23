import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { searchCovers, type CoverReport } from '@/features/catalog/services/coverSearch';
import { errorMessage } from '@/utils/errors';

const LABELS: Record<CoverReport['outcome'], string> = {
  found: 'Couverture ajoutée',
  none: 'Aucune couverture trouvée',
  noIsbn: 'Pas d’ISBN : recherche impossible',
  failed: 'Échec',
};

/** Cherche les couvertures manquantes dès l'ouverture, et rend compte livre par livre. Quitter l'écran arrête la recherche. */
export default function CoversScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { catalog, lookup } = useContainer();
  const [total, setTotal] = useState<number | null>(null);
  const [reports, setReports] = useState<CoverReport[]>([]);
  const [running, setRunning] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stopped = useRef(false);

  const run = useCallback(async () => {
    try {
      const books = await catalog.listWithoutCover();
      setTotal(books.length);
      await searchCovers(
        books,
        { findCover: lookup.findCover, addCover: catalog.addCover },
        (report) => setReports((previous) => [...previous, report]),
        () => stopped.current,
      );
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setRunning(false);
    }
  }, [catalog, lookup]);

  useEffect(() => {
    stopped.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recherche asynchrone
    void run();
    return () => {
      stopped.current = true;
    };
  }, [run]);

  const found = reports.filter(({ outcome }) => outcome === 'found').length;
  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      data={reports}
      keyExtractor={(report) => report.id}
      ListHeaderComponent={
        <View style={styles.header}>
          {error ? <Body tone="danger">{error}</Body> : null}
          {total === 0 ? <Body>Tous vos livres ont une couverture.</Body> : null}
          {total ? (
            <Body strong>
              {`${running ? 'Recherche en cours' : reports.length < total ? 'Recherche arrêtée' : 'Recherche terminée'} : ` +
                `${reports.length} sur ${total}, ${found} couverture${found > 1 ? 's' : ''} ajoutée${found > 1 ? 's' : ''}`}
            </Body>
          ) : null}
          {running && total ? <Button label="Arrêter" selected={false} onPress={() => (stopped.current = true)} /> : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.report, { borderColor: theme.border }]}>
          <Body strong>{item.title}</Body>
          <Body tone={item.outcome === 'failed' ? 'danger' : item.outcome === 'found' ? 'default' : 'muted'}>
            {item.detail ? `${LABELS[item.outcome]} : ${item.detail}` : LABELS[item.outcome]}
          </Body>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  header: { gap: 12, paddingBottom: 12 },
  report: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
});
