import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverImage } from '@/components/CoverImage';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { missingVolumes } from '@/features/catalog/series';
import { SeriesProgress } from '@/features/catalog/ui/SeriesProgress';
import { useQuery } from '@/hooks/useQuery';

export default function SeriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { catalog } = useContainer();
  const { data, error, reload } = useQuery(catalog.listSeries);
  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}
      data={data ?? []}
      keyExtractor={(series) => series.id}
      ListHeaderComponent={
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          Séries
        </Text>
      }
      ListEmptyComponent={
        error ? (
          <View style={styles.empty}>
            <Body tone="danger">{error}</Body>
            <Button label="Réessayer" onPress={reload} />
          </View>
        ) : data ? (
          <Body>Aucune série. Indiquez une série et un tome dans la fiche d’un livre : elle apparaîtra ici.</Body>
        ) : undefined
      }
      renderItem={({ item }) => {
        const missing = missingVolumes(item.volumes, item.total);
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/series/[id]', params: { id: item.id } })}
            style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <CoverImage cover={item.cover} title={item.name} style={styles.picture} />
            <View style={styles.facts}>
              <Body strong>{item.name}</Body>
              {item.total ? null : <Body tone="muted">{`${item.books} livre${item.books > 1 ? 's' : ''}`}</Body>}
              <SeriesProgress series={item} />
              {missing ? <Body>Manque : {missing}</Body> : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  title: { fontSize: 28, fontWeight: '700' },
  empty: { gap: 16 },
  picture: { width: 72 },
  facts: { flex: 1, gap: 2 },
  item: { flexDirection: 'row', padding: 14, gap: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
});
