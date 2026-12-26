import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { applyTheme, useContainer } from '@/bootstrap/AppProvider';
import { Logo } from '@/components/Brand';
import { Chip, ChoiceField } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { UpdateSettings } from '@/features/updates/UpdateSettings';
import { DEFAULT_BAR_HEIGHT, DEFAULT_GRID_COLUMNS, DEFAULT_SEARCH, DEFAULT_SUMMARY_LINES, type AppSettings } from '@/database/repositories/settingsRepository';

const THEMES: { value: AppSettings['theme']; label: string }[] = [
  { value: 'system', label: 'Comme le téléphone' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const COLUMNS: AppSettings['gridColumns'][] = [2, 3, 4, 5];

const BAR_HEIGHTS: { value: AppSettings['barHeight']; label: string }[] = [{ value: 'narrow', label: 'Étroit' }, { value: 'wide', label: 'Large' }];

const SUMMARY_LINES = [
  ...[5, 10, 20].map((value) => ({ value: String(value), label: String(value) })),
  { value: '0', label: 'Tout' },
];
const SEARCH_LIMITS = [5, 10, 20, 30].map((value) => ({ value: String(value), label: String(value) }));
const SEARCH_EDITIONS: { value: AppSettings['searchEditions']; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'latest', label: 'La plus récente' },
];
const SEARCH_LANGUAGES: { value: AppSettings['searchLanguage']; label: string }[] = [
  { value: 'french', label: 'Français' },
  { value: 'all', label: 'Toutes' },
];

export default function SettingsScreen() {
  const { settings } = useContainer();
  const router = useRouter();
  const [theme, setTheme] = useState<AppSettings['theme'] | null>(null);
  const [columns, setColumns] = useState<AppSettings['gridColumns'] | null>(null);
  const [summaryLines, setSummaryLines] = useState<AppSettings['summaryLines'] | null>(null);
  const [barHeight, setBarHeight] = useState<AppSettings['barHeight'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([settings.get('theme'), settings.get('gridColumns'), settings.get('summaryLines'), settings.get('barHeight')]).then(
      ([savedTheme, savedColumns, savedLines, savedHeight]) => {
        setBarHeight(savedHeight ?? DEFAULT_BAR_HEIGHT);
        setSummaryLines(savedLines ?? DEFAULT_SUMMARY_LINES);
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

  const chooseBarHeight = async (value: AppSettings['barHeight']) => {
    try {
      await settings.set('barHeight', value);
      setBarHeight(value);
      setError(null);
    } catch {
      setError("Le réglage n'a pas pu être enregistré.");
    }
  };

  const chooseSummaryLines = async (value: AppSettings['summaryLines']) => {
    try {
      await settings.set('summaryLines', value);
      setSummaryLines(value);
      setError(null);
    } catch {
      setError("Le réglage n'a pas pu être enregistré.");
    }
  };

  return (
    <Screen>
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
        <ChoiceField
          label="Hauteur des barres de recherche et de tri"
          choices={BAR_HEIGHTS}
          value={barHeight ?? ''}
          onChange={(value) => chooseBarHeight(value as AppSettings['barHeight'])}
        />
        <ChoiceField
          label="Lignes de résumé affichées"
          choices={SUMMARY_LINES}
          value={String(summaryLines)}
          onChange={(value) => chooseSummaryLines(Number(value) as AppSettings['summaryLines'])}
        />
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
      <SearchCard />
      <UpdateSettings />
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

function SearchCard() {
  const { settings } = useContainer();
  const [values, setValues] = useState<typeof DEFAULT_SEARCH | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([settings.get('searchLimit'), settings.get('searchEditions'), settings.get('searchLanguage')]).then(
      ([limit, editions, language]) =>
        setValues({
          searchLimit: limit ?? DEFAULT_SEARCH.searchLimit,
          searchEditions: editions ?? DEFAULT_SEARCH.searchEditions,
          searchLanguage: language ?? DEFAULT_SEARCH.searchLanguage,
        }),
      () => setError('Réglage illisible.'),
    );
  }, [settings]);

  const save = async <K extends keyof typeof DEFAULT_SEARCH>(key: K, value: AppSettings[K]) => {
    try {
      await settings.set(key, value);
      setValues((current) => current && { ...current, [key]: value });
      setError(null);
    } catch {
      setError("Le réglage n'a pas pu être enregistré.");
    }
  };

  return (
    <Card title="Recherche par titre ou auteur">
      {values ? (
        <>
          <ChoiceField
            label="Nombre de résultats"
            choices={SEARCH_LIMITS}
            value={String(values.searchLimit)}
            onChange={(value) => save('searchLimit', Number(value) as AppSettings['searchLimit'])}
          />
          <ChoiceField
            label="Éditions d’une même œuvre"
            choices={SEARCH_EDITIONS}
            value={values.searchEditions}
            onChange={(value) => save('searchEditions', value as AppSettings['searchEditions'])}
          />
          <ChoiceField
            label="Langue des livres"
            choices={SEARCH_LANGUAGES}
            value={values.searchLanguage}
            onChange={(value) => save('searchLanguage', value as AppSettings['searchLanguage'])}
          />
        </>
      ) : null}
      {error ? <Body tone="danger">{error}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', gap: 12 },
  plate: { height: 240 },
});
