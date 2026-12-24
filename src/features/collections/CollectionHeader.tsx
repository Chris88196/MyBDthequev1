import { StyleSheet, Text } from 'react-native';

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
      <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
        {current.name}
        <Text style={[styles.count, { color: theme.textMuted }]}>{`  ${current.books} œuvre${current.books > 1 ? 's' : ''}`}</Text>
      </Text>
      <Text style={[styles.change, { color: theme.accent }]}>Changer ▾</Text>
    </Dropdown>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16 },
  title: { flex: 1, fontSize: 22, lineHeight: 30, fontFamily: fonts.extraBold },
  count: { fontSize: 14, fontFamily: fonts.regular },
  change: { fontSize: 15, fontFamily: fonts.semiBold },
});
