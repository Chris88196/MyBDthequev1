import { useCallback } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { useQuery } from '@/hooks/useQuery';
import type { SearchResult } from '@/services/lookup/textSearch';

/** Collections où se trouve déjà chaque proposition, par ISBN ; relues après chaque ajout. `results` doit être stable. */
export function useOwned(results: Pick<SearchResult, 'isbn' | 'isbns'>[]) {
  const { catalog } = useContainer();
  const load = useCallback(async () => {
    const entries = await Promise.all(results.map(async ({ isbn, isbns }) => {
      const known = (await Promise.all(isbns.map(catalog.findByIsbn))).flat();
      return [isbn, [...new Set(known.map(({ collection }) => collection))].join(' », « ')] as const;
    }));
    return Object.fromEntries(entries) as Record<string, string>;
  }, [catalog, results]);
  return useQuery(load).data;
}
