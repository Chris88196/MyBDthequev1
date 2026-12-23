import { useCallback, useRef, useState } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { useQuery } from '@/hooks/useQuery';
import type { CollectionQuery } from '@/types/catalog';

const PAGE = 60;

/** Collection paginée : on relit d'un bloc tout ce qui est déjà affiché après une modification. */
export function useCollection({ search, sort }: CollectionQuery) {
  const { catalog } = useContainer();
  const [pages, setPages] = useState({ key: '', count: 1 });
  const key = `${sort}-${search}`;
  const count = pages.key === key ? pages.count : 1;
  const load = useCallback(async () => {
    const [items, total] = await Promise.all([
      catalog.list({ search, sort }, 0, count * PAGE),
      catalog.count(search),
    ]);
    return { items, total, key, search };
  }, [catalog, search, sort, count, key]);
  const query = useQuery(load);
  const requested = useRef('');
  const loadMore = () => {
    const { data } = query;
    // onEndReached se déclenche plusieurs fois pour la même fin de liste.
    const next = `${key}-${count + 1}`;
    if (!data || data.key !== key || data.items.length >= data.total || data.items.length < count * PAGE || requested.current === next) return;
    requested.current = next;
    setPages({ key, count: count + 1 });
  };
  return { ...query, loadMore };
}
