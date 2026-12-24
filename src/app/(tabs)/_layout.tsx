import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { fonts, useTheme } from '@/components/theme';
import { useCurrentCollection } from '@/features/collections/CurrentCollection';

export default function TabsLayout() {
  const theme = useTheme();
  const { id } = useCurrentCollection();
  // Les onglets n'ont de sens qu'avec une collection ouverte.
  if (!id) return <Redirect href="/" />;
  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      backgroundColor={theme.backgroundAlt}
      indicatorColor={theme.accentSoft}
      iconColor={{ default: theme.textMuted, selected: theme.accent }}
      labelStyle={{
        default: { color: theme.textMuted, fontFamily: fonts.semiBold },
        selected: { color: theme.accent, fontFamily: fonts.semiBold },
      }}>
      <NativeTabs.Trigger name="works">
        <NativeTabs.Trigger.Label>Œuvres</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="books.vertical" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="series">
        <NativeTabs.Trigger.Label>Séries</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.stack" md="layers" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="add">
        <NativeTabs.Trigger.Label>Ajouter</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="plus.circle" md="add_circle" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="wishlist">
        <NativeTabs.Trigger.Label>Souhaits</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="heart" md="favorite" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Paramètres</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape" md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
