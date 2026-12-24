import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { useQuery } from '@/hooks/useQuery';
import type { Collection } from '@/types/catalog';

interface CurrentCollection {
  /** Collection ouverte ; null seulement si la liste n'a pas pu être lue. */
  current: Collection | null;
  all: Collection[];
  choose: (id: string) => void;
}

const Context = createContext<CurrentCollection | null>(null);
const NONE: Collection[] = [];

/** Collection ouverte dans les onglets : celle qu'on vient de choisir, sinon la dernière utilisée, sinon la première. */
export function CurrentCollectionProvider({ children }: { children: ReactNode }) {
  const { collections, settings } = useContainer();
  const { data, loading } = useQuery(collections.list);
  const [id, setId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    settings.get('lastCollectionId')
      .then((last) => setId((chosen) => chosen ?? last), () => undefined)
      .finally(() => setReady(true));
  }, [settings]);

  const choose = useCallback(
    (next: string) => {
      setId(next);
      // Simple confort au prochain lancement : un échec d'écriture ne gêne pas l'ouverture.
      settings.set('lastCollectionId', next).catch(() => undefined);
    },
    [settings],
  );
  const all = data ?? NONE;
  const value = useMemo(
    () => ({ all, current: all.find((collection) => collection.id === id) ?? all[0] ?? null, choose }),
    [all, id, choose],
  );
  if (!ready || loading) return null;
  return <Context value={value}>{children}</Context>;
}

export function useCurrentCollection() {
  const value = useContext(Context);
  if (!value) throw new Error('useCurrentCollection doit être utilisé sous CurrentCollectionProvider');
  return value;
}

/** Identifiant de la collection ouverte ; vide si elle est inconnue, ce qui ne correspond à aucune œuvre. */
export const useCollectionId = () => useCurrentCollection().current?.id ?? '';
