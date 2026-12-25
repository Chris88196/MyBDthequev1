import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, EmptyState } from '@/components/Brand';
import { CoverImage } from '@/components/CoverImage';
import { Dropdown } from '@/components/Dropdown';
import { IconButton } from '@/components/IconButton';
import { listMargins, SectionedList } from '@/components/SectionedList';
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
  { value: 'RATING', label: 'Note' },
  { value: 'ADDED_AT', label: 'Ajout récent' },
];
const TYPING_PAUSE_MS = 150;
/** Espace entre deux colonnes. */
const GAP = 12;
const LIST_GAP = { column: GAP, row: 16 };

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
  /** Choix habituel, gardé d'une fois sur l'autre. */
  const [usualCollapsed, setUsualCollapsed] = useState(false);
  /** Le tri par série réunit toujours les séries au départ, sans toucher au choix habituel. */
  const [seriesCollapsed, setSeriesCollapsed] = useState(true);
  const collapsed = sort === 'SERIES' ? seriesCollapsed : usualCollapsed;
  const sortLabel = SORTS.find(({ value }) => value === sort)!.label;
  const { data, error, reload, listKey, loadNext, loadPrevious, jumpTo } = useCollection({ collectionId: useCollectionId(), search, sort, reversed, collapsed });
  const [gridColumns, setGridColumns] = useState<AppSettings['gridColumns']>(DEFAULT_GRID_COLUMNS);
  const columns = layout === 'grid' ? gridColumns : 1;
  const itemWidth = (width - listMargins(data?.sections) - (columns - 1) * GAP) / columns;

  useEffect(() => {
    settings.get('collectionLayout').then((value) => value && setLayout(value), () => undefined);
    settings.get('collapseSeries').then((value) => setUsualCollapsed(value ?? false), () => undefined);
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
    if (sort === 'SERIES') return setSeriesCollapsed(!collapsed);
    setUsualCollapsed(!collapsed);
    settings.set('collapseSeries', !collapsed).catch(() => undefined);
  };
  const changeSort = (next: typeof sort) => {
    setSort(next);
    setSeriesCollapsed(true);
  };
  const open = (item: CollectionItem) =>
    router.push({ pathname: item.grouped === null ? '/books/[id]' : '/series/[id]', params: { id: item.id } });

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <Backdrop />
      <CollectionHeader />
      <View style={styles.bar}>
        <Text style={[styles.barLabel, { color: theme.text }]}>Recherche</Text>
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
        {text ? <IconButton small icon={{ ios: 'xmark', android: 'close' }} label="Effacer la recherche" onPress={() => setText('')} /> : null}
      </View>
      <View style={[styles.bar, styles.lastBar]}>
        <Text style={[styles.barLabel, { color: theme.text }]}>Tri</Text>
        <View style={styles.sort}>
          <Dropdown
            accessibilityLabel={`Trier par ${sortLabel.toLowerCase()}, changer`}
            choices={SORTS}
            value={sort}
            onChange={changeSort}
            style={[styles.sortButton, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
            <Text numberOfLines={1} style={[styles.sortLabel, { color: theme.text }]}>{`${sortLabel} ▾`}</Text>
          </Dropdown>
        </View>
        <IconButton
          small
          icon={{ ios: 'arrow.up.arrow.down', android: 'swap_vert' }}
          label="Inverser l’ordre"
          selected={reversed}
          onPress={() => setReversed(!reversed)}
        />
        <IconButton
          small
          icon={{ ios: 'square.stack.3d.up', android: 'stacks' }}
          label="Réunir les séries"
          selected={collapsed}
          onPress={toggleCollapsed}
        />
        <IconButton
          small
          icon={layout === 'grid' ? { ios: 'list.bullet', android: 'view_list' } : { ios: 'square.grid.2x2', android: 'grid_view' }}
          label={layout === 'grid' ? 'Afficher en liste' : 'Afficher en grille'}
          onPress={toggleLayout}
        />
      </View>
      <SectionedList
        data={data}
        listKey={listKey}
        columns={columns}
        gap={LIST_GAP}
        onNext={loadNext}
        onPrevious={loadPrevious}
        onJump={jumpTo}
        header={
          data?.search ? (
            <Body tone="muted">
              <Figure>{data.total}</Figure>
              {` résultat${data.total > 1 ? 's' : ''}`}
            </Body>
          ) : undefined
        }
        empty={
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
              <Button label="Ajouter une œuvre" onPress={() => router.navigate('/add')} />
            </EmptyState>
          ) : undefined
        }
        renderItem={(item) =>
          layout === 'grid' ? (
            <GridItem item={item} width={itemWidth} columns={columns} withAuthor={sort === 'AUTHOR'} onPress={() => open(item)} />
          ) : (
            <BookListItem item={item} onPress={() => open(item)} />
          )
        }
      />
    </View>
  );
}

interface GridItemProps {
  item: CollectionItem;
  width: number;
  columns: number;
  /** Pour le tri par auteur : son nom sous le titre. */
  withAuthor: boolean;
  onPress: () => void;
}

function GridItem({ item, width, columns, withAuthor, onPress }: GridItemProps) {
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
      {withAuthor && item.authors ? (
        <Text numberOfLines={2} style={[styles.author, columns > 3 && styles.smallTitle, { color: theme.textMuted }]}>{`(${item.authors})`}</Text>
      ) : null}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 },
  lastBar: { paddingBottom: 8 },
  barLabel: { fontSize: 14, fontFamily: fonts.semiBold },
  search: {
    flex: 1, minHeight: 34, borderWidth: 1, borderRadius: 17, paddingHorizontal: 14, paddingVertical: 0, fontSize: 15, fontFamily: fonts.regular,
  },
  sort: { flex: 1 },
  sortButton: { minHeight: 30, borderRadius: 15, borderWidth: 1, paddingHorizontal: 12, justifyContent: 'center' },
  sortLabel: { fontSize: 14, fontFamily: fonts.semiBold },
  edge: { height: 3, marginHorizontal: 8, marginBottom: 1, borderTopLeftRadius: 3, borderTopRightRadius: 3, opacity: 0.7 },
  backEdge: { marginHorizontal: 16, opacity: 0.4 },
  stack: { padding: 4, borderRadius: 11, borderWidth: 1 },
  badge: { position: 'absolute', top: 14, right: 8 },
  empty: { gap: 16, paddingTop: 24 },
  gridTitle: { fontSize: 14, lineHeight: 19, marginTop: 8, fontFamily: fonts.semiBold },
  author: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  smallTitle: { fontSize: 12, lineHeight: 16 },
});
