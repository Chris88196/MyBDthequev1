import { useEffect, useRef, useState, type ReactNode } from 'react';

import { errorMessage } from '@/utils/errors';

import { Body, Screen } from './ui';

/** Charge une valeur une seule fois : un formulaire ne doit pas être réinitialisé pendant la saisie. */
export function LoadOnce<T>({ load, children }: { load: () => Promise<T | null>; children: (value: T) => ReactNode }) {
  const loader = useRef(load);
  const [state, setState] = useState<{ value: T | null; message: string | null }>({ value: null, message: null });
  useEffect(() => {
    loader.current().then(
      (value) => setState({ value, message: value === null ? 'Cet élément n’existe plus.' : null }),
      (cause) => setState({ value: null, message: errorMessage(cause) }),
    );
  }, []);
  if (state.value !== null) return children(state.value);
  return <Screen>{state.message ? <Body tone="danger">{state.message}</Body> : null}</Screen>;
}
