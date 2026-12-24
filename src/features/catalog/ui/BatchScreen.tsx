import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/Brand';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { errorMessage } from '@/utils/errors';

interface Report {
  id: string;
  title: string;
}

interface Props<R extends Report> {
  /** Traitement complet, lancé à l'ouverture. Doit être stable. */
  run: (onTotal: (total: number) => void, onReport: (report: R) => void, isStopped: () => boolean) => Promise<void>;
  emptyText: string;
  /** Bilan ajouté à l'avancement. */
  summary: (reports: R[]) => string;
  describe: (report: R) => { text: string; tone: 'default' | 'muted' | 'danger' };
}

/** Recherche en série avec compte rendu ligne par ligne. Quitter l'écran l'arrête. */
export function BatchScreen<R extends Report>({ run, emptyText, summary, describe }: Props<R>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [total, setTotal] = useState<number | null>(null);
  const [reports, setReports] = useState<R[]>([]);
  const [running, setRunning] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    stopped.current = false;
    run(setTotal, (report) => setReports((previous) => [...previous, report]), () => stopped.current)
      .catch((cause) => setError(errorMessage(cause)))
      .finally(() => setRunning(false));
    return () => {
      stopped.current = true;
    };
  }, [run]);

  const state = running ? 'Recherche en cours' : total !== null && reports.length < total ? 'Recherche arrêtée' : 'Recherche terminée';
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Backdrop />
      <FlatList
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        data={reports}
        keyExtractor={(report) => report.id}
        ListHeaderComponent={
          <View style={styles.header}>
            {error ? <Body tone="danger">{error}</Body> : null}
            {total === 0 ? <Body>{emptyText}</Body> : null}
            {total ? <Body strong>{`${state} : ${reports.length} sur ${total}, ${summary(reports)}`}</Body> : null}
            {running && total ? <Button label="Arrêter" selected={false} onPress={() => (stopped.current = true)} /> : null}
          </View>
        }
        renderItem={({ item }) => {
          const { text, tone } = describe(item);
          return (
            <View style={[styles.report, { borderColor: theme.border }]}>
              <Body strong>{item.title}</Body>
              <Body tone={tone}>{text}</Body>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16 },
  header: { gap: 12, paddingBottom: 12 },
  report: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
});
