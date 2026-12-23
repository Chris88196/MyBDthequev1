import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { brand, MOTION_MS, useTheme } from '@/components/theme';
import { Body, Figure } from '@/components/ui';
import type { SeriesSummary } from '@/types/catalog';

import { seriesProgress } from '../series';

/** Part des albums possédés, en barre horizontale. Rien tant que le nombre d'albums est inconnu. */
export function SeriesProgress({ series }: { series: Pick<SeriesSummary, 'volumes' | 'total'> }) {
  const theme = useTheme();
  const progress = seriesProgress(series);
  if (!progress) return null;
  const { owned, total, percent } = progress;
  return (
    <View style={styles.block}>
      <View style={[styles.track, { backgroundColor: theme.accentSoft }]}>
        <Animated.View style={[styles.fill, { width: `${percent}%`, transitionProperty: 'width', transitionDuration: MOTION_MS }]} />
      </View>
      <Body tone="muted">
        <Figure>{owned}</Figure>
        {` album${owned > 1 ? 's' : ''} sur ${total} (${percent} %)`}
      </Body>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4, paddingTop: 4 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundImage: brand.gradient },
});
