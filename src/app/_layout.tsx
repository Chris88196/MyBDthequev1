import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AppProvider } from '@/bootstrap/AppProvider';
import { themes } from '@/components/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = dark ? themes.dark : themes.light;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: {
          ...base.colors,
          primary: theme.primary,
          background: theme.background,
          card: theme.surface,
          text: theme.text,
          border: theme.border,
        },
      }}>
      <StatusBar style="auto" />
      <AppProvider>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Retour' }} />
          <Stack.Screen name="editions/new" options={{ title: 'Nouvelle fiche' }} />
          <Stack.Screen name="editions/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="editions/[id]/edit" options={{ title: 'Modifier l’édition' }} />
          <Stack.Screen name="works/[id]" options={{ title: 'Modifier l’œuvre' }} />
          <Stack.Screen name="copies/new" options={{ title: 'Nouvel exemplaire' }} />
          <Stack.Screen name="copies/[id]" options={{ title: 'Exemplaire' }} />
          <Stack.Screen name="diagnostic/index" options={{ title: 'Diagnostic' }} />
        </Stack>
      </AppProvider>
    </ThemeProvider>
  );
}
