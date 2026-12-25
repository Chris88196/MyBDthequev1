import { useSyncExternalStore } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';

export function useUpdates() {
  const { updates } = useContainer();
  return { ...updates, state: useSyncExternalStore(updates.subscribe, updates.getState) };
}
