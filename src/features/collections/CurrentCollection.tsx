import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

const Context = createContext<{ id: string | null; choose: (id: string) => void } | null>(null);

/** Collection ouverte, choisie sur l'accueil. Volontairement oubliée à la fermeture : on repart de l'accueil. */
export function CurrentCollectionProvider({ children }: { children: ReactNode }) {
  const [id, choose] = useState<string | null>(null);
  return <Context value={useMemo(() => ({ id, choose }), [id])}>{children}</Context>;
}

export function useCurrentCollection() {
  const current = useContext(Context);
  if (!current) throw new Error('useCurrentCollection doit être utilisé sous CurrentCollectionProvider');
  return current;
}

/** Identifiant de la collection ouverte ; vide si aucune ne l'est, ce qui ne correspond à aucune œuvre. */
export const useCollectionId = () => useCurrentCollection().id ?? '';
