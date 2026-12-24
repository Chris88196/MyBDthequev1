import { StyleSheet, Text, View } from 'react-native';

import { CoverImage } from '@/components/CoverImage';
import { brand, fonts, radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body } from '@/components/ui';
import type { CollectionItem } from '@/types/catalog';

import { ratingLabel, starsText } from '../rating';
import { seriesLabel } from '../series';

export const describe = (item: CollectionItem) =>
  item.grouped !== null ? `Série ${item.title}, ${item.grouped} œuvres` :
  [item.title, seriesLabel(item), item.authors, item.publisher, item.year].filter(Boolean).join(', ') +
  (item.rating === null ? '' : `, ${ratingLabel(item.rating)}`);

/** Nombre d'œuvres d'une série réunie. */
export function GroupBadge({ count }: { count: number }) {
  return (
    <View style={styles.badge}>
      <Text maxFontSizeMultiplier={1.3} style={styles.badgeText}>{count}</Text>
    </View>
  );
}

export function BookListItem({ item, onPress }: { item: CollectionItem; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={describe(item)}
      onPress={onPress}
      style={[styles.listItem, 
        item.grouped === null
          ? { backgroundColor: theme.surface, borderColor: theme.border }
          : { backgroundColor: theme.accentSoft, borderColor: brand.violet },
      ]}>
      <CoverImage cover={item.cover} title="" style={styles.listCover} />
      <View style={styles.listText}>
        <Body strong>{item.title}</Body>
        {item.grouped === null ? null : <Body tone="muted">{`Série, ${item.grouped} œuvres`}</Body>}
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
  badge: { minWidth: 26, borderRadius: 13, paddingHorizontal: 7, paddingVertical: 2, alignItems: 'center', backgroundColor: brand.violet },
  badgeText: { color: brand.onBrand, fontSize: 13, lineHeight: 20, fontFamily: fonts.bold },
  listCover: { width: 60 },
  listText: { flex: 1, gap: 2 },
});
