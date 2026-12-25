import { useCallback, useEffect, useRef, useState } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { alignStart, PAGE, startOf } from '@/components/listRows';
import { useQuery } from '@/hooks/useQuery';
import type { CollectionItem, CollectionQuery, ListSection } from '@/types/catalog';

interface Shown {
  key: string;
  sections: ListSection[];
  from: number;
  items: CollectionItem[];
}

/**
 * Partie affichée d'une collection. Elle grandit vers le bas et vers le haut, et seul ce qui manque est lu, sauf après
 * une modification où tout l'affiché est relu.
 */
export function useCollection({ collectionId, search, sort, reversed, collapsed }: CollectionQuery) {
  const { catalog, changes } = useContainer();
  const key = `${collectionId}-${sort}-${reversed}-${collapsed}-${search}`;
  /** `jump` compte les accès rapides : chacun commence une nouvelle liste. */
  const [range, setRange] = useState({ key: '', from: 0, to: PAGE, jump: 0 });
  const { from, to } = range.key === key ? range : { from: 0, to: PAGE };
  const listKey = `${key}-${range.key === key ? range.jump : 0}`;
  const shown = useRef<Shown | null>(null);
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
    const query = { collectionId, search, sort, reversed, collapsed };
    const started = version.current;
    const before = shown.current?.key === listKey ? shown.current : null;
    const list = (start: number, end: number) => (end > start ? catalog.list(query, start, end - start) : Promise.resolve([]));
    let next: Shown;
    if (before && from <= before.from && to >= before.from + before.items.length) {
      const [above, below] = await Promise.all([list(from, before.from), list(before.from + before.items.length, to)]);
      next = { ...before, from, items: [...above, ...before.items, ...below] };
    } else {
      const sections = await catalog.sections(query);
      // Une modification a pu déplacer les sections.
      const start = alignStart(sections, from);
      next = { key: listKey, sections, from: start, items: await list(start, Math.max(to, start + PAGE)) };
    }
    // Une modification survenue pendant la lecture rend ces pages douteuses : elles ne sont pas gardées.
    if (version.current === started) shown.current = next;
    return { ...next, total: next.sections.reduce((sum, { count }) => sum + count, 0), search };
  }, [catalog, collectionId, search, sort, reversed, collapsed, from, to, listKey]);
  const query = useQuery(load);

  const { data } = query;
  const current = data?.key === listKey ? data : null;
  const show = (change: { from?: number; to?: number; jump?: number }) =>
    setRange({ from, to, jump: range.key === key ? range.jump : 0, ...change, key });
  return {
    ...query,
    listKey,
    // Ces deux événements se répètent pour un même bord : tant que la suite n'est pas lue, la demande reste la même.
    loadNext() {
      if (!current) return;
      const end = current.from + current.items.length;
      if (end < current.total) show({ from: current.from, to: end + PAGE });
    },
    loadPrevious() {
      if (!current || current.from === 0) return;
      show({ from: alignStart(current.sections, Math.max(0, current.from - PAGE)), to: current.from + current.items.length });
    },
    jumpTo(label: string) {
      const start = data && startOf(data.sections, label);
      if (start !== null) show({ from: start, to: start + PAGE, jump: (range.key === key ? range.jump : 0) + 1 });
    },
  };
}
