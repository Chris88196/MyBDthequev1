import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { AppProvider } from '@/bootstrap/AppProvider';
import { fonts, themes } from '@/components/theme';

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
        <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Retour' }} />
          <Stack.Screen name="books/new" options={{ title: 'Nouveau livre' }} />
          <Stack.Screen name="books/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="books/[id]/edit" options={{ title: 'Modifier le livre' }} />
          <Stack.Screen name="series/[id]" options={{ title: '' }} />
          <Stack.Screen name="cover" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="covers" options={{ title: 'Couvertures manquantes' }} />
          <Stack.Screen name="series-update" options={{ title: 'Mise à jour des séries' }} />
          <Stack.Screen name="diagnostic/index" options={{ title: 'Diagnostic' }} />
        </Stack>
      </AppProvider>
    </ThemeProvider>
  );
}
