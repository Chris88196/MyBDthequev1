export interface ChangeSignal {
  emit(): void;
  subscribe(listener: () => void): () => void;
}

/** Prévient les écrans ouverts que la base a changé ; ils relisent alors leurs données. */
export function createChangeSignal(): ChangeSignal {
  const listeners = new Set<() => void>();
  return {
    emit: () => [...listeners].forEach((listener) => listener()),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
