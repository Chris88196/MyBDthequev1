import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { brand, radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body } from '@/components/ui';

import { KINDS, progressOf } from './labels';
import { useUpdates } from './useUpdates';

/** Avancement de la mise à jour en cours, à toucher pour le détail. Rien quand il n'y en a pas. */
export function UpdateBanner() {
  const theme = useTheme();
  const router = useRouter();
  const { state } = useUpdates();
  if (state.status !== 'running' && state.status !== 'waiting') return null;
  const phase = state.phases.find(({ done, total }) => total === null || done < total) ?? state.phases.at(-1);
  if (!phase) return null;
  const waiting = state.status === 'waiting';
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityHint="Affiche le détail"
      onPress={() => router.push('/updates')}
      style={[styles.banner, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
      <Body tone={waiting ? 'highlight' : 'muted'}>
        {waiting ? 'Mise à jour en attente de connexion' : `Mise à jour des ${KINDS[phase.kind]} : ${progressOf(phase)}`}
      </Body>
      <View style={[styles.track, { backgroundColor: theme.accentSoft }]}>
        <View style={[styles.fill, { width: `${phase.total ? (phase.done / phase.total) * 100 : 0}%` }]} />
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  banner: { gap: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.field, borderWidth: 1 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundImage: brand.gradient },
});
