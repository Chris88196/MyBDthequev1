import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createChangeSignal } from '@/utils/changeSignal';

import { useCollection } from './useCollection';

const mockRows = Array.from({ length: 150 }, (_, i) => ({ id: String(i) }));
const mockList = jest.fn(async (_query: unknown, offset: number, limit: number) => mockRows.slice(offset, offset + limit));
const mockContainer = { catalog: { list: mockList, count: async () => mockRows.length }, changes: createChangeSignal() };
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));

it('ne lit que la page suivante, et relit tout ce qui est affiché après une modification', async () => {
  const { result } = await renderHook(() => useCollection({ collectionId: 'c', search: '', sort: 'TITLE', reversed: false, collapsed: false }));
  await waitFor(() => expect(result.current.data?.items).toHaveLength(60));
  await act(async () => result.current.loadMore());
  await waitFor(() => expect(result.current.data?.items).toHaveLength(120));
  await act(async () => mockContainer.changes.emit());
  await waitFor(() => expect(mockList).toHaveBeenCalledTimes(3));
  await act(async () => result.current.loadMore());
  await waitFor(() => expect(result.current.data?.items).toEqual(mockRows));
  expect(mockList.mock.calls.map(([, offset, limit]) => [offset, limit])).toEqual([[0, 60], [60, 60], [0, 120], [120, 60]]);
});
