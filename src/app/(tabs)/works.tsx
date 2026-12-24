import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, EmptyState } from '@/components/Brand';
import { CoverImage } from '@/components/CoverImage';
import { Dropdown } from '@/components/Dropdown';
import { Chip } from '@/components/form';
import { IconButton } from '@/components/IconButton';
import { brand, fonts, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, Figure } from '@/components/ui';
import { DEFAULT_GRID_COLUMNS, type AppSettings } from '@/database/repositories/settingsRepository';
import { BookListItem, describe, GroupBadge } from '@/features/catalog/ui/BookListItem';
import { useCollection } from '@/features/catalog/ui/useCollection';
import { CollectionHeader } from '@/features/collections/CollectionHeader';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import type { CollectionItem, CollectionQuery } from '@/types/catalog';

const SORTS: { value: CollectionQuery['sort']; label: string }[] = [
  { value: 'TITLE', label: 'Titre' },
  { value: 'SERIES', label: 'Série' },
  { value: 'AUTHOR', label: 'Auteur' },
  { value: 'YEAR', label: 'Année' },
  { value: 'ADDED_AT', label: 'Ajout récent' },
];
const TYPING_PAUSE_MS = 150;
/** Espace entre deux colonnes. */
const GAP = 12;

export default function WorksScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { settings } = useContainer();
  const { width } = useWindowDimensions();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [sort, setSort] = useState<CollectionQuery['sort']>('TITLE');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [reversed, setReversed] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { data, error, loadMore, reload } = useCollection({ collectionId: useCollectionId(), search, sort, reversed, collapsed });
  const [gridColumns, setGridColumns] = useState<AppSettings['gridColumns']>(DEFAULT_GRID_COLUMNS);
  const columns = layout === 'grid' ? gridColumns : 1;

  useEffect(() => {
    settings.get('collectionLayout').then((value) => value && setLayout(value), () => undefined);
    settings.get('collapseSeries').then((value) => setCollapsed(value ?? false), () => undefined);
  }, [settings]);

  // L'onglet reste ouvert pendant qu'on change ce réglage dans les Paramètres : il est relu à chaque retour.
  useFocusEffect(
    useCallback(() => {
      settings.get('gridColumns').then((value) => value && setGridColumns(value), () => undefined);
    }, [settings]),
  );

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), text ? TYPING_PAUSE_MS : 0);
    return () => clearTimeout(timer);
  }, [text]);

  const toggleLayout = () => {
    const next = layout === 'grid' ? 'list' : 'grid';
    setLayout(next);
    // Simple préférence : si l'écriture échoue, l'affichage choisi reste actif pour la session.
    settings.set('collectionLayout', next).catch(() => undefined);
  };
  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
    settings.set('collapseSeries', !collapsed).catch(() => undefined);
  };
  const open = (item: CollectionItem) =>
    router.push({ pathname: item.grouped === null ? '/books/[id]' : '/series/[id]', params: { id: item.id } });

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <Backdrop />
      <CollectionHeader />
      <View style={styles.searchBar}>
        <TextInput
          accessibilityLabel="Rechercher"
          placeholder="Titre, série, auteur, ISBN…"
          placeholderTextColor={theme.textMuted}
          selectionColor={theme.accent}
          value={text}
          onChangeText={setText}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.search, { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border }]}
        />
        {text ? <Chip label="Effacer" accessibilityLabel="Effacer la recherche" onPress={() => setText('')} /> : null}
      </View>
      <FlatList
        // FlatList ne peut pas changer de nombre de colonnes sans être recréée.
        key={columns}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        data={data?.items ?? []}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        keyExtractor={(item) => item.id}
        onEndReached={loadMore}
        onEndReachedThreshold={1}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.tools}>
              <View style={styles.sort}>
                <Dropdown
                  accessibilityLabel={`Trier par ${SORTS.find(({ value }) => value === sort)!.label.toLowerCase()}, changer`}
                  choices={SORTS}
                  value={sort}
                  onChange={setSort}
                  style={[styles.sortButton, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                  <Text numberOfLines={1} style={[styles.sortLabel, { color: theme.text }]}>
                    {`Tri : ${SORTS.find(({ value }) => value === sort)!.label} ▾`}
                  </Text>
                </Dropdown>
              </View>
              <IconButton
                icon={{ ios: 'arrow.up.arrow.down', android: 'swap_vert' }}
                label="Inverser l’ordre"
                selected={reversed}
                onPress={() => setReversed(!reversed)}
              />
              <IconButton
                icon={{ ios: 'square.stack.3d.up', android: 'stacks' }}
                label="Réunir les séries"
                selected={collapsed}
                onPress={toggleCollapsed}
              />
              <IconButton
                icon={layout === 'grid' ? { ios: 'list.bullet', android: 'view_list' } : { ios: 'square.grid.2x2', android: 'grid_view' }}
                label={layout === 'grid' ? 'Afficher en liste' : 'Afficher en grille'}
                onPress={toggleLayout}
              />
            </View>
            {data?.search ? (
              <Body tone="muted">
                <Figure>{data.total}</Figure>
                {` résultat${data.total > 1 ? 's' : ''}`}
              </Body>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Body tone="danger">{error}</Body>
              <Button label="Réessayer" onPress={reload} />
            </View>
          ) : data?.search ? (
            <Body>Aucune œuvre ne correspond à « {data.search} ».</Body>
          ) : data ? (
            <EmptyState>
              <Body>Aucune œuvre pour l’instant.</Body>
              <Button label="Ajouter une œuvre" onPress={() => router.push('/books/new')} />
            </EmptyState>
          ) : undefined
        }
        renderItem={({ item }) =>
          layout === 'grid' ? (
            <GridItem item={item} width={(width - 32 - (columns - 1) * GAP) / columns} columns={columns} onPress={() => open(item)} />
          ) : (
            <BookListItem item={item} onPress={() => open(item)} />
          )
        }
      />
    </View>
  );
}

function GridItem({ item, width, columns, onPress }: { item: CollectionItem; width: number; columns: number; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Touchable accessibilityRole="button" accessibilityLabel={describe(item)} onPress={onPress} style={{ width }}>
      {/* À deux colonnes, la petite image serait floue. */}
      {item.grouped === null ? (
        <CoverImage cover={item.cover} title={item.title} size={columns === 2 ? 'full' : 'thumbnail'} />
      ) : (
        <View>
          {/* Tranches d'une pile : la vignette d'une série se distingue d'une œuvre. */}
          <View style={[styles.edge, styles.backEdge, { backgroundColor: brand.violet }]} />
          <View style={[styles.edge, { backgroundColor: brand.violet }]} />
          <View style={[styles.stack, { backgroundColor: theme.accentSoft, borderColor: brand.violet }]}>
            <CoverImage cover={item.cover} title={item.title} size={columns === 2 ? 'full' : 'thumbnail'} />
          </View>
          <View style={styles.badge}>
            <GroupBadge count={item.grouped} />
          </View>
        </View>
      )}
      <Text numberOfLines={2} style={[styles.gridTitle, columns > 3 && styles.smallTitle, { color: theme.text }]}>
        {item.title}
      </Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  row: { gap: GAP },
  header: { gap: 8 },
  screen: { flex: 1 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 },
  search: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 24, paddingHorizontal: 18, fontSize: 16, fontFamily: fonts.regular },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sort: { flex: 1 },
  sortButton: { minHeight: 42, borderRadius: 21, borderWidth: 1, paddingHorizontal: 16, justifyContent: 'center' },
  sortLabel: { fontSize: 15, fontFamily: fonts.semiBold },
  edge: { height: 3, marginHorizontal: 8, marginBottom: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, opacity: 0.7 },
  backEdge: { marginHorizontal: 16, opacity: 0.4 },
  stack: { padding: 4, borderRadius: 11, borderWidth: 1 },
  badge: { position: 'absolute', top: 14, right: 8 },
  empty: { gap: 16, paddingTop: 24 },
  gridTitle: { fontSize: 14, lineHeight: 19, marginTop: 8, fontFamily: fonts.semiBold },
  smallTitle: { fontSize: 12, lineHeight: 16 },
});
