import { StyleSheet, View } from 'react-native';

import { CoverImage } from '@/components/CoverImage';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body } from '@/components/ui';
import type { CollectionItem } from '@/types/catalog';

import { ratingLabel, starsText } from '../rating';
import { seriesLabel } from '../series';

export const describe = (item: CollectionItem) =>
  [item.title, seriesLabel(item), item.authors, item.publisher, item.year].filter(Boolean).join(', ') +
  (item.rating === null ? '' : `, ${ratingLabel(item.rating)}`);

export function BookListItem({ item, onPress }: { item: CollectionItem; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={describe(item)}
      onPress={onPress}
      style={[styles.listItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <CoverImage cover={item.cover} title="" style={styles.listCover} />
      <View style={styles.listText}>
        <Body strong>{item.title}</Body>
        {item.series ? <Body>{seriesLabel(item)}</Body> : null}
        {item.authors ? <Body>{item.authors}</Body> : null}
        {item.rating === null ? null : <Body tone="highlight">{starsText(item.rating)}</Body>}
        {item.publisher || item.year ? <Body tone="muted">{[item.publisher, item.year].filter(Boolean).join(', ')}</Body> : null}
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  listItem: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.card, borderWidth: 1 },
  listCover: { width: 60 },
  listText: { flex: 1, gap: 2 },
});
