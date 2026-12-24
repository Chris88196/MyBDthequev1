import { useCallback, useEffect, useRef, useState } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { useQuery } from '@/hooks/useQuery';
import type { CollectionItem, CollectionQuery } from '@/types/catalog';

const PAGE = 60;

/** Collection paginée : seule la page suivante est lue, sauf après une modification où tout l'affiché est relu. */
export function useCollection({ collectionId, search, sort, reversed, collapsed }: CollectionQuery) {
  const { catalog, changes } = useContainer();
  const [pages, setPages] = useState({ key: '', count: 1 });
  const key = `${collectionId}-${sort}-${reversed}-${collapsed}-${search}`;
  const count = pages.key === key ? pages.count : 1;
  const shown = useRef<{ key: string; items: CollectionItem[] } | null>(null);
  const version = useRef(0);
  // Abonné avant useQuery : une modification oublie les pages lues, puis déclenche la relecture.
  useEffect(
    () =>
      changes.subscribe(() => {
        shown.current = null;
        version.current++;
      }),
    [changes],
  );
  const load = useCallback(async () => {
    const before = shown.current;
    const started = version.current;
    const known = before?.key === key && before.items.length === (count - 1) * PAGE ? before.items : [];
    const [added, total] = await Promise.all([
      catalog.list({ collectionId, search, sort, reversed, collapsed }, known.length, count * PAGE - known.length),
      catalog.count({ collectionId, search, collapsed }),
    ]);
    const items = [...known, ...added];
    // Une modification survenue pendant la lecture rend ces pages douteuses : elles ne sont pas gardées.
    if (version.current === started) shown.current = { key, items };
    return { items, total, key, search };
  }, [catalog, collectionId, search, sort, reversed, collapsed, count, key]);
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
