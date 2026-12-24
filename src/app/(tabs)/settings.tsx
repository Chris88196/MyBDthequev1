import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { applyTheme, useContainer } from '@/bootstrap/AppProvider';
import { Logo } from '@/components/Brand';
import { Chip } from '@/components/form';
import { brand } from '@/components/theme';
import { Body, Button, Card, Screen } from '@/components/ui';
import { DEFAULT_GRID_COLUMNS, type AppSettings } from '@/database/repositories/settingsRepository';

const THEMES: { value: AppSettings['theme']; label: string }[] = [
  { value: 'system', label: 'Comme le téléphone' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const COLUMNS: AppSettings['gridColumns'][] = [2, 3, 4, 5];

export default function SettingsScreen() {
  const { settings } = useContainer();
  const router = useRouter();
  const [theme, setTheme] = useState<AppSettings['theme'] | null>(null);
  const [columns, setColumns] = useState<AppSettings['gridColumns'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([settings.get('theme'), settings.get('gridColumns')]).then(
      ([savedTheme, savedColumns]) => {
        setTheme(savedTheme ?? 'system');
        setColumns(savedColumns ?? DEFAULT_GRID_COLUMNS);
      },
      () => setError('Réglage illisible.'),
    );
  }, [settings]);

  const choose = async (value: AppSettings['theme']) => {
    try {
      await settings.set('theme', value);
      setTheme(value);
      applyTheme(value);
      setError(null);
    } catch {
      setError("Le réglage n'a pas pu être enregistré.");
    }
  };

  const chooseColumns = async (value: AppSettings['gridColumns']) => {
    try {
      await settings.set('gridColumns', value);
      setColumns(value);
      setError(null);
    } catch {
      setError("Le réglage n'a pas pu être enregistré.");
    }
  };

  return (
    <Screen title="Paramètres">
      <Card title="Apparence">
        {THEMES.map(({ value, label }) => (
          <Button key={value} label={label} selected={theme === value} onPress={() => choose(value)} />
        ))}
        <Body>Colonnes de la grille des œuvres</Body>
        <View style={styles.choices}>
          {COLUMNS.map((value) => (
            <Chip
              key={value}
              label={String(value)}
              accessibilityLabel={`${value} colonnes`}
              selected={columns === value}
              onPress={() => chooseColumns(value)}
            />
          ))}
        </View>
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
      <Card title="Couvertures">
        <Body tone="muted">Cherche sur internet la couverture des œuvres qui n’en ont pas, dans toutes les collections. Seul leur ISBN est envoyé.</Body>
        <Button label="Chercher les couvertures manquantes" onPress={() => router.push('/covers')} />
      </Card>
      <Card title="Séries">
        <Body tone="muted">
          Cherche sur internet une vignette et le nombre d’albums de chaque série, dans toutes les collections. Seuls son nom et l’ISBN de ses premiers tomes sont
          envoyés. Une vignette déjà présente est gardée.
        </Body>
        <Button label="Mettre à jour les séries" onPress={() => router.push('/series-update')} />
      </Card>
      <Card title="Application">
        <View style={styles.plate}>
          <Logo />
        </View>
        <Body>Version {Constants.expoConfig?.version ?? 'inconnue'}</Body>
        <Button label="Diagnostic et prototypes" onPress={() => router.push('/diagnostic')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', gap: 12 },
  plate: { aspectRatio: 733 / 594, borderRadius: 14, padding: 12, backgroundColor: brand.night },
});
