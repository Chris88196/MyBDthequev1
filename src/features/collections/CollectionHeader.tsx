import { StyleSheet, Text, View } from 'react-native';

import { LogoMark } from '@/components/Brand';
import { Dropdown } from '@/components/Dropdown';
import { fonts, useTheme } from '@/components/theme';

import { useCurrentCollection } from './CurrentCollection';

/** Nom de la collection ouverte, en haut des onglets. Le toucher permet d'en changer sans quitter l'onglet. */
export function CollectionHeader() {
  const theme = useTheme();
  const { current, all, choose } = useCurrentCollection();
  if (!current) return null;
  return (
    <Dropdown
      accessibilityLabel={`Collection ${current.name}, changer`}
      choices={all.map(({ id, name, books }) => ({ value: id, label: `${name} (${books})` }))}
      value={current.id}
      onChange={choose}
      style={styles.header}>
      <LogoMark size={36} />
      <View style={styles.name}>
        <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>{current.name}</Text>
        <Text style={[styles.arrow, { color: theme.accent }]}>▾</Text>
      </View>
      <Text style={[styles.count, { color: theme.textMuted }]}>{`${current.books} œuvre${current.books > 1 ? 's' : ''}`}</Text>
    </Dropdown>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1, fontSize: 22, lineHeight: 30, fontFamily: fonts.extraBold },
  count: { fontSize: 14, fontFamily: fonts.regular },
  arrow: { fontSize: 20, lineHeight: 30, fontFamily: fonts.semiBold },
});
