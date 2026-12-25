import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/Brand';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { KINDS, PAUSE_NOTE, progressOf } from '@/features/updates/labels';
import { needsRetry, type UpdatePhase, type UpdateState } from '@/features/updates/updater';
import { useUpdates } from '@/features/updates/useUpdates';

const TITLES: Record<UpdateState['status'], string> = {
  idle: 'Aucune mise à jour en cours.',
  running: 'Mise à jour en cours',
  waiting: 'Connexion perdue : reprise à votre retour dans Bulleo',
  stopped: 'Mise à jour arrêtée',
  done: 'Mise à jour terminée',
};

/** Suivi des mises à jour ; quitter l'écran ne les arrête pas. */
export default function UpdatesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { state, stop, resume, retry } = useUpdates();
  const { status, phases, error } = state;
  const missed = needsRetry(state);
  // Le plus récent en haut : l'avancement reste visible sans faire défiler.
  const rows = phases.flatMap(({ id, reports }) => reports.map((report) => ({ ...report, key: `${id}-${report.id}` }))).reverse();
  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Backdrop />
      <FlatList
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        data={rows}
        keyExtractor={({ key }) => key}
        ListHeaderComponent={
          <View style={styles.header}>
            <Body strong>{TITLES[status]}</Body>
            {error ? <Body tone="danger">{error}</Body> : null}
            {phases.map((phase) => (
              <Body key={phase.id}>{summary(phase)}</Body>
            ))}
            {status === 'running' ? <Button label="Arrêter" selected={false} onPress={stop} /> : null}
            {status === 'stopped' || status === 'waiting' ? <Button label="Reprendre" onPress={resume} /> : null}
            {status === 'done' && missed ? <Button label={`Réessayer sans réponse (${missed})`} onPress={retry} /> : null}
            {status === 'running' ? <Body tone="muted">{PAUSE_NOTE}</Body> : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.report, { borderColor: theme.border }]}>
            <Body strong>{item.title}</Body>
            <Body tone={item.gained ? 'default' : item.outcome === 'retry' ? 'danger' : 'muted'}>{item.text}</Body>
          </View>
        )}
      />
    </View>
  );
}

function summary(phase: UpdatePhase): string {
  const updated = phase.reports.filter(({ gained }) => gained).length;
  const name = `${KINDS[phase.kind][0]!.toUpperCase()}${KINDS[phase.kind].slice(1)}`;
  // Le délai réglé dans les Paramètres peut tout écarter.
  if (phase.total === 0) return `${name} : rien à mettre à jour pour l’instant`;
  return `${name} : ${progressOf(phase)}${updated ? `, ${updated} complétée${updated > 1 ? 's' : ''}` : ''}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16 },
  header: { gap: 12, paddingBottom: 12 },
  report: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
});
