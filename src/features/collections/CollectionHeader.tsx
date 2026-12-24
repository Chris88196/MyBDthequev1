import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { LogoMark } from '@/components/Brand';
import { fonts, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { useQuery } from '@/hooks/useQuery';

import { useCollectionId } from './CurrentCollection';

/** Nom de la collection ouverte, en haut des onglets. Le toucher ramène à l'accueil. */
export function CollectionHeader() {
  const theme = useTheme();
  const router = useRouter();
  const { collections } = useContainer();
  const id = useCollectionId();
  const { data } = useQuery(useCallback(() => collections.get(id), [collections, id]));
  const name = data?.name ?? '';
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={`Collection ${name}, revenir à l’accueil`}
      onPress={() => router.dismissTo('/')}
      style={styles.header}>
      <LogoMark size={36} />
      <View style={styles.name}>
        <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
          {name}
        </Text>
      </View>
      <Text style={[styles.change, { color: theme.accent }]}>Changer</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16 },
  name: { flex: 1 },
  title: { fontSize: 22, lineHeight: 30, fontFamily: fonts.extraBold },
  change: { fontSize: 15, fontFamily: fonts.semiBold },
});
