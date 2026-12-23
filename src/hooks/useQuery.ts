import { useCallback, useEffect, useRef, useState } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { errorMessage } from '@/utils/errors';

/** Lit des données et les relit à chaque modification de la bibliothèque. `load` doit être stable. */
export function useQuery<T>(load: () => Promise<T>) {
  const { changes } = useContainer();
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null, error: null, loading: true,
  });
  // Numéro de la dernière demande, partagé par toutes les lectures de cet écran.
  const latest = useRef(0);
  const ignorePending = useCallback(() => void latest.current++, []);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await load();
      // Une réponse dépassée par une demande plus récente est ignorée.
      if (request === latest.current) setState({ data, error: null, loading: false });
    } catch (cause) {
      if (request === latest.current) setState({ data: null, error: errorMessage(cause), loading: false });
    }
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture asynchrone
    void reload();
    const unsubscribe = changes.subscribe(reload);
    return () => {
      ignorePending();
      unsubscribe();
    };
  }, [changes, reload, ignorePending]);

  return { ...state, reload };
}
