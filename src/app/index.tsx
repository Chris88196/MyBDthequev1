import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, Logo } from '@/components/Brand';
import { brand, radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, Figure } from '@/components/ui';
import { useCurrentCollection } from '@/features/collections/CurrentCollection';
import { useQuery } from '@/hooks/useQuery';
import type { Collection } from '@/types/catalog';

/** Accueil : le logo en haut, les collections en bas. */
export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const focused = useIsFocused();
  const { collections } = useContainer();
  const { choose } = useCurrentCollection();
  const { data, error, reload } = useQuery(collections.list);

  const open = ({ id }: Collection) => {
    choose(id);
    router.push('/works');
  };

  return (
    <View style={[styles.half, { backgroundColor: theme.background }]}>
      {/* Le haut est sombre dans les deux thèmes. L'accueil reste monté sous les autres écrans. */}
      {focused ? <StatusBar style="light" /> : null}
      <View style={[styles.half, styles.logo, { paddingTop: insets.top + 12 }]}>
        <Logo />
      </View>
      <View style={styles.half}>
        <Backdrop />
        <FlatList
          contentContainerStyle={styles.content}
          data={data ?? []}
          keyExtractor={({ id }) => id}
          ListEmptyComponent={
            error ? (
              <View style={styles.error}>
                <Body tone="danger">{error}</Body>
                <Button label="Réessayer" onPress={reload} />
              </View>
            ) : undefined
          }
          ListFooterComponent={data ? <Body tone="muted">Appui long sur une collection pour la renommer ou la supprimer.</Body> : undefined}
          renderItem={({ item }) => {
            const edit = () => router.push({ pathname: '/collections/edit', params: { id: item.id } });
            return (
              <Touchable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${item.books} œuvre${item.books > 1 ? 's' : ''}`}
                accessibilityActions={[{ name: 'longpress', label: 'Renommer ou supprimer' }]}
                onAccessibilityAction={edit}
                onPress={() => open(item)}
                onLongPress={edit}
                style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={styles.name}>
                  <Body strong>{item.name}</Body>
                </View>
                <Body tone="muted">
                  <Figure>{item.books}</Figure>
                  {` œuvre${item.books > 1 ? 's' : ''}`}
                </Body>
              </Touchable>
            );
          }}
        />
        <View style={[styles.add, { paddingBottom: insets.bottom + 12 }]}>
          <Button label="+ Nouvelle collection" onPress={() => router.push('/collections/edit')} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  half: { flex: 1 },
  logo: { backgroundColor: brand.night, paddingHorizontal: 16, paddingBottom: 16 },
  content: { padding: 16, gap: 10 },
  error: { gap: 16 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 18, paddingVertical: 12,
    borderRadius: radius.card, borderWidth: 1,
  },
  name: { flex: 1 },
  add: { paddingHorizontal: 16, paddingTop: 4 },
});
