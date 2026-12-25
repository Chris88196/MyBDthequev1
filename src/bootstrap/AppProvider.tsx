import * as SplashScreen from 'expo-splash-screen';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

import { ErrorView } from '@/components/ErrorView';
import type { AppSettings } from '@/database/repositories/settingsRepository';

import { createContainer, type Container } from './container';

const ContainerContext = createContext<Container | null>(null);

export function useContainer(): Container {
  const container = useContext(ContainerContext);
  if (!container) throw new Error('useContainer doit être utilisé sous AppProvider');
  return container;
}

export function applyTheme(theme: AppSettings['theme']) {
  Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<Container | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    try {
      const created = await createContainer();
      applyTheme((await created.settings.get('theme')) ?? 'system');
      setError(null);
      setContainer(created);
      // Entretien sans incidence sur le démarrage : un échec sera retenté au prochain lancement.
      created.images.removeOrphanFiles().catch(() => undefined);
      created.updates.restore().catch(() => undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      SplashScreen.hide();
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- démarrage asynchrone unique
    void start();
  }, [start]);

  if (error) {
    return <ErrorView title="Impossible d'ouvrir la bibliothèque" message={error} onRetry={start} />;
  }
  if (!container) return null;
  return <ContainerContext value={container}>{children}</ContainerContext>;
}
export type { Container } from './container';
