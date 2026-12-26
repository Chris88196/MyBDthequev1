import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop, Logo } from '@/components/Brand';
import { IconButton } from '@/components/IconButton';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, Figure } from '@/components/ui';
import { useCurrentCollection } from '@/features/collections/CurrentCollection';
import { moveItem } from '@/features/collections/reorder';
import { ReorderableList } from '@/features/collections/ReorderableList';
import { UpdateBanner } from '@/features/updates/UpdateBanner';
import { useQuery } from '@/hooks/useQuery';
import type { Collection } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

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

  // L'ordre choisi s'affiche tout de suite, puis celui de la base le remplace.
  const [order, setOrder] = useState<{ ids: string[]; from: Collection[] | null } | null>(null);
  const list = data ? (order?.from === data ? order.ids.flatMap((id) => data.find((each) => each.id === id) ?? []) : data) : [];
  const reorder = (ids: string[]) => {
    setOrder({ ids, from: data });
    collections.reorder(ids).catch((cause) => {
      setOrder(null);
      Alert.alert('Ordre non enregistré', errorMessage(cause));
    });
  };
  const step = (item: Collection, by: -1 | 1) => {
    const from = list.indexOf(item);
    const to = from + by;
    if (to >= 0 && to < list.length) reorder(moveItem(list, from, to).map(({ id }) => id));
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Backdrop />
      <View style={[styles.logo, { marginTop: insets.top + 12 }]}>
        <Logo compact />
      </View>
      <View style={styles.space} />
      <View style={[styles.settings, { top: insets.top + 8 }]}>
        <IconButton icon={{ ios: 'gearshape', android: 'settings' }} label="Paramètres" onPress={() => router.push('/settings')} />
      </View>
      <View style={styles.bottom}>
        {error ? (
          <View style={styles.error}>
            <Body tone="danger">{error}</Body>
            <Button label="Réessayer" onPress={reload} />
          </View>
        ) : null}
        <View style={styles.banner}>
          <UpdateBanner />
        </View>
        <ReorderableList
          items={list}
          gap={10}
          onReorder={reorder}
          footer={list.length > 1 ? <Body tone="muted">Pour changer l’ordre : appui long sur une collection, puis glisser.</Body> : undefined}
          renderItem={(item, lift, lifted) => (
            <Touchable
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${item.books} œuvre${item.books > 1 ? 's' : ''}`}
              accessibilityActions={[{ name: 'up', label: 'Monter' }, { name: 'down', label: 'Descendre' }]}
              onAccessibilityAction={({ nativeEvent }) => step(item, nativeEvent.actionName === 'up' ? -1 : 1)}
              onPress={() => open(item)}
              onLongPress={lift}
              style={[styles.item, { backgroundColor: theme.surface, borderColor: lifted ? theme.accent : theme.border }]}>
              <View style={styles.name}>
                <Body strong>{item.name}</Body>
              </View>
              <Body tone="muted">
                <Figure>{item.books}</Figure>
                {` œuvre${item.books > 1 ? 's' : ''}`}
              </Body>
              <Touchable
                accessibilityRole="button"
                accessibilityLabel={`Modifier ${item.name}`}
                hitSlop={8}
                onPress={() => router.push({ pathname: '/collections/edit', params: { id: item.id } })}
                style={styles.edit}>
                <SymbolView name={{ ios: 'pencil', android: 'edit' }} size={20} tintColor={theme.textMuted} />
              </Touchable>
            </Touchable>
          )}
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
  logo: { height: '30%' },
  /** Détache le logo des collections. */
  space: { height: '10%' },
  bottom: { flex: 1 },
  settings: { position: 'absolute', right: 16 },
  error: { gap: 16, paddingHorizontal: 16 },
  banner: { paddingHorizontal: 16 },
  edit: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 18, paddingRight: 10, paddingVertical: 10,
    borderRadius: radius.card, borderWidth: 1,
  },
  name: { flex: 1 },
  add: { position: 'absolute', right: 16, bottom: 16 },
});
