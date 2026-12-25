import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AppProvider } from '@/bootstrap/AppProvider';
import { Intro } from '@/components/Intro';
import { fonts, themes } from '@/components/theme';
import { CurrentCollectionProvider } from '@/features/collections/CurrentCollection';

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
          primary: theme.accent,
          background: theme.background,
          card: theme.background,
          text: theme.text,
          border: theme.border,
        },
      }}>
      <StatusBar style="auto" />
      <AppProvider>
        <CurrentCollectionProvider>
          <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 } }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Retour' }} />
            <Stack.Screen name="settings" options={{ title: 'Paramètres' }} />
            <Stack.Screen name="books/new" options={{ title: 'Nouvelle œuvre' }} />
            <Stack.Screen name="books/[id]/index" options={{ title: '' }} />
            <Stack.Screen name="books/[id]/edit" options={{ title: 'Modifier l’œuvre' }} />
            <Stack.Screen name="collections/edit" options={{ title: '' }} />
            <Stack.Screen name="collections/transfer" options={{ title: 'Importer ou exporter' }} />
            <Stack.Screen name="series/[id]" options={{ title: '' }} />
            <Stack.Screen name="search" options={{ title: 'Choisir une œuvre' }} />
            <Stack.Screen name="cover" options={{ headerShown: false, animation: 'fade' }} />
            <Stack.Screen name="books-update" options={{ title: 'Mise à jour des œuvres' }} />
            <Stack.Screen name="updates" options={{ title: 'Mises à jour' }} />
            <Stack.Screen name="diagnostic/index" options={{ title: 'Diagnostic' }} />
          </Stack>
        </CurrentCollectionProvider>
      </AppProvider>
      <Intro />
    </ThemeProvider>
  );
}
