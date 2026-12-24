import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, EmptyState } from '@/components/Brand';
import { CoverImage } from '@/components/CoverImage';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, ScreenTitle } from '@/components/ui';
import { missingVolumes } from '@/features/catalog/series';
import { SeriesProgress } from '@/features/catalog/ui/SeriesProgress';
import { CollectionHeader } from '@/features/collections/CollectionHeader';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import { useQuery } from '@/hooks/useQuery';

export default function SeriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { catalog } = useContainer();
  const collectionId = useCollectionId();
  const { data, error, reload } = useQuery(useCallback(() => catalog.listSeries(collectionId), [catalog, collectionId]));
  return (
    <View style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <Backdrop />
      <CollectionHeader />
      <FlatList
        contentContainerStyle={styles.content}
        data={data ?? []}
        keyExtractor={(series) => series.id}
        ListHeaderComponent={<ScreenTitle>Séries</ScreenTitle>}
        ListEmptyComponent={
          error ? (
            <View style={styles.empty}>
              <Body tone="danger">{error}</Body>
              <Button label="Réessayer" onPress={reload} />
            </View>
          ) : data ? (
            <EmptyState>
              <Body>Aucune série. Indiquez une série et un tome dans la fiche d’une œuvre : elle apparaîtra ici.</Body>
            </EmptyState>
          ) : undefined
        }
        renderItem={({ item }) => {
          const missing = missingVolumes(item.volumes, item.total);
          return (
            <Touchable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/series/[id]', params: { id: item.id } })}
              style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <CoverImage cover={item.cover} title={item.name} style={styles.picture} />
              <View style={styles.facts}>
                <Body strong>{item.name}</Body>
                {item.total ? null : <Body tone="muted">{`${item.books} œuvre${item.books > 1 ? 's' : ''}`}</Body>}
                <SeriesProgress series={item} />
                {missing ? <Body>Manque : {missing}</Body> : null}
              </View>
            </Touchable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 12 },
  empty: { gap: 16 },
  picture: { width: 72 },
  facts: { flex: 1, gap: 4 },
  item: { flexDirection: 'row', padding: 14, gap: 14, borderRadius: radius.card, borderWidth: 1 },
});
