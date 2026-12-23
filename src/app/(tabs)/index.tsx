import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
  { value: 'ADDED_AT', label: 'Ajout récent' },
  { value: 'YEAR', label: 'Année' },
];

export default function CollectionScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { settings } = useContainer();
  const { width } = useWindowDimensions();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [query, setQuery] = useState<CollectionQuery>({ ownership: 'OWNED', sort: 'TITLE' });
  const { data, error, loadMore, reload } = useCollection(query);
  const columns = layout === 'grid' ? Math.max(3, Math.floor(width / 140)) : 1;

  useEffect(() => {
    settings.get('collectionLayout').then((value) => value && setLayout(value), () => undefined);
  }, [settings]);

  const toggleLayout = () => {
    const next = layout === 'grid' ? 'list' : 'grid';
    setLayout(next);
    // Simple préférence : si l'écriture échoue, l'affichage choisi reste actif pour la session.
    settings.set('collectionLayout', next).catch(() => undefined);
  };
  const open = (item: CollectionItem) => router.push({ pathname: '/editions/[id]', params: { id: item.editionId } });

  return (
    <FlatList
      // FlatList ne peut pas changer de nombre de colonnes sans être recréée.
      key={columns}
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      data={data?.items ?? []}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? styles.row : undefined}
      keyExtractor={(item) => item.editionId}
      onEndReached={loadMore}
      onEndReachedThreshold={1}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            Collection
          </Text>
          <Body tone="muted">
            {data ? `${data.total} édition${data.total > 1 ? 's' : ''}${query.ownership === 'OWNED' ? ' en ma possession' : ' connues'}` : ' '}
          </Body>
          <View style={styles.chips}>
            <Chip
              label="Possédées"
              selected={query.ownership === 'OWNED'}
              onPress={() => setQuery({ ...query, ownership: 'OWNED' })}
            />
            <Chip label="Toutes" selected={query.ownership === 'ALL'} onPress={() => setQuery({ ...query, ownership: 'ALL' })} />
            <Chip label={layout === 'grid' ? 'Afficher en liste' : 'Afficher en grille'} onPress={toggleLayout} />
          </View>
          <View style={styles.chips}>
            {SORTS.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                accessibilityLabel={`Trier par ${label.toLowerCase()}`}
                selected={query.sort === value}
                onPress={() => setQuery({ ...query, sort: value })}
              />
            ))}
          </View>
        </View>
      }
      ListEmptyComponent={
        error ? (
          <View style={styles.empty}>
            <Body tone="danger">{error}</Body>
            <Button label="Réessayer" onPress={reload} />
          </View>
        ) : data ? (
          <View style={styles.empty}>
            <Body>Aucune édition pour l’instant.</Body>
            <Button label="Ajouter un livre ou une BD" onPress={() => router.push('/editions/new')} />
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
        <Body tone="muted">
          {[item.publisher, item.year, item.copyCount > 1 ? `${item.copyCount} exemplaires` : null, item.copyCount === 0 ? 'non possédée' : null]
            .filter(Boolean)
            .join(', ')}
        </Body>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  row: { gap: 12 },
  header: { gap: 12, paddingBottom: 4 },
  title: { fontSize: 28, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { gap: 16, paddingTop: 24 },
  gridTitle: { fontSize: 14, marginTop: 4 },
  listItem: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  listCover: { width: 60 },
  listText: { flex: 1, gap: 2 },
});
