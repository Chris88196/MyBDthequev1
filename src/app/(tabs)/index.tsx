import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, Logo } from '@/components/Brand';
import { IconButton } from '@/components/IconButton';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, Figure } from '@/components/ui';
import { useCurrentCollection } from '@/features/collections/CurrentCollection';
import { useQuery } from '@/hooks/useQuery';
import type { Collection } from '@/types/catalog';

/** Accueil : le logo en haut, les collections en bas, sur un même fond. */
export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { collections } = useContainer();
  const { choose } = useCurrentCollection();
  const { data, error, reload } = useQuery(collections.list);

  const open = ({ id }: Collection) => {
    choose(id);
    router.navigate('/works');
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Backdrop />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Logo />
        <View style={[styles.settings, { top: insets.top + 8 }]}>
          <IconButton icon={{ ios: 'gearshape', android: 'settings' }} label="Paramètres" onPress={() => router.push('/settings')} />
        </View>
      </View>
      <View style={styles.bottom}>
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
          ListFooterComponent={data ? <Body tone="muted">Appui long sur une collection pour la modifier, l’importer ou l’exporter.</Body> : undefined}
          renderItem={({ item }) => {
            const edit = () => router.push({ pathname: '/collections/edit', params: { id: item.id } });
            return (
              <Touchable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${item.books} œuvre${item.books > 1 ? 's' : ''}`}
                accessibilityActions={[{ name: 'longpress', label: 'Modifier' }]}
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
        <View style={styles.add}>
          <IconButton main icon={{ ios: 'plus', android: 'add' }} label="Nouvelle collection" onPress={() => router.push('/collections/edit')} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  /** Le vide sous le logo le détache des collections. */
  top: { flex: 3, paddingBottom: 44 },
  bottom: { flex: 2 },
  settings: { position: 'absolute', right: 16 },
  /** La marge du bas laisse voir la dernière ligne au-dessus du bouton flottant. */
  content: { padding: 16, paddingBottom: 88, gap: 10 },
  error: { gap: 16 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 18, paddingVertical: 12,
    borderRadius: radius.card, borderWidth: 1,
  },
  name: { flex: 1 },
  add: { position: 'absolute', right: 16, bottom: 16 },
});
