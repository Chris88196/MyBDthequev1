import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/form';
import { useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body } from '@/components/ui';

import { MAX_RATING, ratingLabel } from '../rating';

interface Props {
  rating: number | null;
  onRate: (rating: number | null) => void;
}

/** Note du livre. Toucher une étoile la donne ; toucher de nouveau la même met zéro. */
export function RatingStars({ rating, onRate }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        {Array.from({ length: MAX_RATING }, (_, i) => i + 1).map((value) => (
          <Touchable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={`Noter ${value} sur ${MAX_RATING}`}
            accessibilityState={{ selected: rating === value }}
            onPress={() => onRate(rating === value ? 0 : value)}
            style={styles.star}>
            <Text style={[styles.symbol, { color: rating !== null && value <= rating ? theme.highlight : theme.textFaint }]}>
              {rating !== null && value <= rating ? '★' : '☆'}
            </Text>
          </Touchable>
        ))}
      </View>
      <View style={styles.row}>
        <Body tone="muted">{ratingLabel(rating)}</Body>
        {rating === null ? null : <Chip label="Effacer la note" onPress={() => onRate(null)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  star: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 34 },
});
