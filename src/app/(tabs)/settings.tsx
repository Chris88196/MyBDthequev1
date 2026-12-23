import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { applyTheme, useContainer } from '@/bootstrap/AppProvider';
import { Body, Button, Card, Screen } from '@/components/ui';
import type { AppSettings } from '@/database/repositories/settingsRepository';

const THEMES: { value: AppSettings['theme']; label: string }[] = [
  { value: 'system', label: 'Comme le téléphone' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

export default function SettingsScreen() {
  const { settings } = useContainer();
  const router = useRouter();
  const [theme, setTheme] = useState<AppSettings['theme'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    settings.get('theme').then(
      (value) => setTheme(value ?? 'system'),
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

  return (
    <Screen title="Paramètres">
      <Card title="Apparence">
        {THEMES.map(({ value, label }) => (
          <Button key={value} label={label} selected={theme === value} onPress={() => choose(value)} />
        ))}
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
      <Card title="Couvertures">
        <Body tone="muted">Cherche sur internet la couverture des livres qui n’en ont pas. Seul leur ISBN est envoyé.</Body>
        <Button label="Chercher les couvertures manquantes" onPress={() => router.push('/covers')} />
      </Card>
      <Card title="Séries">
        <Body tone="muted">
          Cherche sur internet une vignette et le nombre d’albums de chaque série. Seuls son nom et l’ISBN de ses premiers tomes sont
          envoyés. Une vignette déjà présente est gardée.
        </Body>
        <Button label="Mettre à jour les séries" onPress={() => router.push('/series-update')} />
      </Card>
      <Card title="Application">
        <Body>Version {Constants.expoConfig?.version ?? 'inconnue'}</Body>
        <Button label="Diagnostic et prototypes" onPress={() => router.push('/diagnostic')} />
      </Card>
    </Screen>
  );
}
