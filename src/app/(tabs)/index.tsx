import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverImage } from '@/components/CoverImage';
import { Chip } from '@/components/form';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { useCollection } from '@/features/catalog/ui/useCollection';
import type { CollectionItem, CollectionQuery } from '@/types/catalog';

const SORTS: { value: CollectionQuery['sort']; label: string }[] = [
  { value: 'TITLE', label: 'Titre' },
  { value: 'AUTHOR', label: 'Auteur' },
  { value: 'YEAR', label: 'Année' },
  { value: 'ADDED_AT', label: 'Ajout récent' },
];
const TYPING_PAUSE_MS = 150;

export default function CollectionScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { settings } = useContainer();
  const { width } = useWindowDimensions();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [sort, setSort] = useState<CollectionQuery['sort']>('TITLE');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const { data, error, loadMore, reload } = useCollection({ search, sort });
  const columns = layout === 'grid' ? Math.max(3, Math.floor(width / 140)) : 1;

  useEffect(() => {
    settings.get('collectionLayout').then((value) => value && setLayout(value), () => undefined);
  }, [settings]);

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
  const open = (item: CollectionItem) => router.push({ pathname: '/books/[id]', params: { id: item.id } });

  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 12 }]}>
      <View style={styles.searchBar}>
        <TextInput
          accessibilityLabel="Rechercher"
          placeholder="Titre, auteur, éditeur, ISBN…"
          placeholderTextColor={theme.textMuted}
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
            <View style={styles.chips}>
              {SORTS.map(({ value, label }) => (
                <Chip
                  key={value}
                  label={label}
                  accessibilityLabel={`Trier par ${label.toLowerCase()}`}
                  selected={sort === value}
                  onPress={() => setSort(value)}
                />
              ))}
            </View>
            <View style={styles.summary}>
              <Body tone="muted">
                {data ? `${data.total} ${data.search ? 'résultat' : 'livre'}${data.total > 1 ? 's' : ''}` : ' '}
              </Body>
              <Chip label={layout === 'grid' ? 'Afficher en liste' : 'Afficher en grille'} onPress={toggleLayout} />
            </View>
          </View>
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Body tone="danger">{error}</Body>
              <Button label="Réessayer" onPress={reload} />
            </View>
          ) : data?.search ? (
            <Body>Aucun livre ne correspond à « {data.search} ».</Body>
          ) : data ? (
            <View style={styles.empty}>
              <Body>Aucun livre pour l’instant.</Body>
              <Button label="Ajouter un livre" onPress={() => router.push('/books/new')} />
            </View>
          ) : undefined
        }
        renderItem={({ item }) =>
          layout === 'grid' ? (
            <GridItem item={item} width={(width - 32 - (columns - 1) * 12) / columns} onPress={() => open(item)} />
          ) : (
            <ListItem item={item} onPress={() => open(item)} />
          )
        }
      />
    </View>
  );
}

const describe = (item: CollectionItem) => [item.title, item.authors, item.publisher, item.year].filter(Boolean).join(', ');

function GridItem({ item, width, onPress }: { item: CollectionItem; width: number; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={describe(item)} onPress={onPress} style={{ width }}>
      <CoverImage cover={item.cover} title={item.title} />
      <Text numberOfLines={2} style={[styles.gridTitle, { color: theme.text }]}>
        {item.title}
      </Text>
    </Pressable>
  );
}

function ListItem({ item, onPress }: { item: CollectionItem; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={describe(item)}
      onPress={onPress}
      style={[styles.listItem, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <CoverImage cover={item.cover} title="" style={styles.listCover} />
      <View style={styles.listText}>
        <Body strong>{item.title}</Body>
        {item.authors ? <Body>{item.authors}</Body> : null}
        {item.publisher || item.year ? <Body tone="muted">{[item.publisher, item.year].filter(Boolean).join(', ')}</Body> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  row: { gap: 12 },
  header: { gap: 12, paddingBottom: 4 },
  screen: { flex: 1 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  search: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 24, paddingHorizontal: 18, fontSize: 16 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { gap: 16, paddingTop: 24 },
  gridTitle: { fontSize: 14, marginTop: 4 },
  listItem: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  listCover: { width: 60 },
  listText: { flex: 1, gap: 2 },
});
