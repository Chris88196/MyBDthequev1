import { useMemo, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import type { ListSection } from '@/types/catalog';

import { INDEX_BAR_WIDTH, IndexBar } from './IndexBar';
import { indexEntries, toRows } from './listRows';
import { fonts, useTheme } from './theme';

export interface SectionedData<T> {
  sections: ListSection[];
  /** Éléments lus, placés à partir de `from` dans la liste complète. */
  items: T[];
  from: number;
}

interface Props<T extends { id: string }> {
  data: SectionedData<T> | null;
  /** Change quand la liste doit repartir de son début : autre tri, ou accès à une section. */
  listKey: string;
  columns?: number;
  /** Espace entre deux colonnes, et entre deux lignes. */
  gap: { column: number; row: number };
  renderItem: (item: T) => ReactElement;
  onJump: (label: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  header?: ReactElement;
  empty?: ReactElement;
}

/** Liste découpée en sections, lue par morceaux autour de la section choisie, avec une barre d'accès rapide. */
export function SectionedList<T extends { id: string }>(props: Props<T>) {
  const { data, listKey, columns = 1, gap, renderItem, onJump, onPrevious, onNext, header, empty } = props;
  const theme = useTheme();
  const rows = useMemo(() => (data ? toRows(data.sections, data.items, data.from, columns) : []), [data, columns]);
  const entries = useMemo(() => indexEntries(data?.sections ?? []), [data?.sections]);
  return (
    <View style={styles.fill}>
      <FlatList
        // Une liste neuve commence en haut, quelle que soit la hauteur des lignes précédentes.
        key={`${listKey}-${columns}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={entries.length === 0}
        contentContainerStyle={[styles.content, { gap: gap.row }, entries.length > 0 && styles.besideBar]}
        data={rows}
        keyExtractor={({ key }) => key}
        onEndReached={onNext}
        onEndReachedThreshold={1}
        onStartReached={onPrevious}
        onStartReachedThreshold={1}
        // Les lignes ajoutées au-dessus ne déplacent pas ce qui est affiché.
        maintainVisibleContentPosition={MAINTAIN}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item: row }) =>
          row.kind === 'header' ? (
            <Text accessibilityRole="header" style={[styles.title, { color: theme.accent, borderColor: theme.border }]}>
              {row.label}
            </Text>
          ) : (
            <View style={[styles.row, { gap: gap.column }]}>
              {row.items.map((item) => (
                <View key={item.id} style={columns === 1 ? styles.fill : undefined}>
                  {renderItem(item)}
                </View>
              ))}
            </View>
          )
        }
      />
      {entries.length ? <IndexBar entries={entries} onSelect={onJump} /> : null}
    </View>
  );
}

const MAINTAIN = { minIndexForVisible: 0 };
/** Marges de gauche et de droite de la liste, barre comprise. */
export const listMargins = (sections: ListSection[] | undefined) => 16 + (indexEntries(sections ?? []).length ? INDEX_BAR_WIDTH : 16);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  besideBar: { paddingRight: INDEX_BAR_WIDTH },
  title: { fontSize: 18, lineHeight: 26, fontFamily: fonts.extraBold, borderBottomWidth: 1 },
  row: { flexDirection: 'row' },
});
