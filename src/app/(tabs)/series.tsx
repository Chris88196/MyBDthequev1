import { useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { useTheme } from '@/components/theme';
import { Body, Button } from '@/components/ui';
import { missingVolumes } from '@/features/catalog/series';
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
        const missing = missingVolumes(item.volumes);
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/series/[id]', params: { id: item.id } })}
            style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Body strong>{item.name}</Body>
            <Body tone="muted">{`${item.books} livre${item.books > 1 ? 's' : ''}`}</Body>
            {missing ? <Body>Manque : {missing}</Body> : null}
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
  item: { padding: 14, gap: 2, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
});
