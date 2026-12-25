import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createChangeSignal } from '@/utils/changeSignal';

import { useCollection } from './useCollection';

const mockRows = Array.from({ length: 150 }, (_, i) => ({ id: String(i) }));
const mockSections = [{ label: 'A', count: 70 }, { label: 'B', count: 80 }];
const mockList = jest.fn(async (_query: unknown, offset: number, limit: number) => mockRows.slice(offset, offset + limit));
const mockContainer = { catalog: { list: mockList, sections: async () => mockSections }, changes: createChangeSignal() };
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));

it('ne lit que la page suivante, et relit tout ce qui est affiché après une modification', async () => {
  const { result } = await renderHook(() => useCollection({ collectionId: 'c', search: '', sort: 'TITLE', reversed: false, collapsed: false }));
  await waitFor(() => expect(result.current.data?.items).toHaveLength(60));
  await act(async () => result.current.loadNext());
  await waitFor(() => expect(result.current.data?.items).toHaveLength(120));
  await act(async () => mockContainer.changes.emit());
  await waitFor(() => expect(mockList).toHaveBeenCalledTimes(3));
  await act(async () => result.current.loadNext());
  await waitFor(() => expect(result.current.data?.items).toEqual(mockRows));
  expect(mockList.mock.calls.map(([, offset, limit]) => [offset, limit])).toEqual([[0, 60], [60, 60], [0, 120], [120, 60]]);
});

it('va à une section, puis lit ce qui la précède sans rien relire', async () => {
  mockList.mockClear();
  const { result } = await renderHook(() => useCollection({ collectionId: 'c', search: '', sort: 'TITLE', reversed: false, collapsed: false }));
  await waitFor(() => expect(result.current.data?.items).toHaveLength(60));
  const before = result.current.listKey;
  await act(async () => result.current.jumpTo('B'));
  await waitFor(() => expect(result.current.data).toMatchObject({ from: 70, items: mockRows.slice(70, 130) }));
  expect(result.current.listKey).not.toBe(before);
  await act(async () => result.current.loadPrevious());
  await waitFor(() => expect(result.current.data).toMatchObject({ from: 0, items: mockRows.slice(0, 130) }));
  await act(async () => result.current.loadPrevious());
  await act(async () => result.current.jumpTo('Z'));
  expect(mockList.mock.calls.map(([, offset, limit]) => [offset, limit])).toEqual([[0, 60], [70, 60], [0, 70]]);
});
