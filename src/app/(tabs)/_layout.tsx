import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/components/theme';

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      backgroundColor={theme.surface}
      indicatorColor={theme.border}
      iconColor={{ default: theme.textMuted, selected: theme.primary }}
      labelStyle={{ default: { color: theme.textMuted }, selected: { color: theme.primary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Collection</NativeTabs.Trigger.Label>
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
