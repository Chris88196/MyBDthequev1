import { AppState } from 'react-native';

/** Présence de l'application à l'écran : Android suspend ses attentes et peut couper ses connexions quand elle n'y est pas. */
export function createActivity() {
  let leaves = 0;
  const listeners = new Set<() => void>();
  AppState.addEventListener('change', (next) => {
    if (next === 'active') [...listeners].forEach((listener) => listener());
    else leaves++;
  });
  const onReturn = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  return {
    leaves: () => leaves,
    onReturn,
    whenActive: () =>
      AppState.currentState === 'active'
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            const stop = onReturn(() => {
              stop();
              resolve();
            });
          }),
  };
}
