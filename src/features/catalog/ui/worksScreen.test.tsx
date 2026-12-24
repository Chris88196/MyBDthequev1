import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import WorksScreen from '@/app/(tabs)/works';

const base = { series: null, volume: null, authors: null, publisher: null, year: null, rating: null, cover: null };
const mockItems = [{ ...base, id: 's', title: 'Blacksad', grouped: 3 }, { ...base, id: 'b', title: 'Abel', grouped: null }];
const mockPush = jest.fn();
const mockContainer = {
  catalog: { list: jest.fn(async (_query: object, _offset: number, _limit: number) => mockItems), count: async () => 2 },
  settings: { get: async () => null, set: jest.fn(async () => undefined) },
  images: { uri: () => 'file:///c.jpg' }, changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/features/collections/CurrentCollection', () => ({
  useCollectionId: () => 'c',
  useCurrentCollection: () => ({ current: { id: 'c', name: 'Mes BD', books: 4 }, all: [{ id: 'c', name: 'Mes BD', books: 4 }], choose: jest.fn() }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

it('trie, inverse et réunit les séries, puis ouvre une série ou une œuvre', async () => {
  await render(<WorksScreen />);
  const lastQuery = () => mockContainer.catalog.list.mock.calls.at(-1)![0];
  await waitFor(() => expect(lastQuery()).toEqual({ collectionId: 'c', search: '', sort: 'TITLE', reversed: false, collapsed: false }));
  await fireEvent.press(screen.getByLabelText('Trier par titre, changer'));
  await fireEvent.press(screen.getByLabelText('Auteur'));
  await fireEvent.press(screen.getByLabelText('Inverser l’ordre'));
  await fireEvent.press(screen.getByLabelText('Réunir les séries'));
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'AUTHOR', reversed: true, collapsed: true }));
  expect(mockContainer.settings.set).toHaveBeenCalledWith('collapseSeries', true);
  await fireEvent.press(await screen.findByLabelText('Série Blacksad, 3 œuvres'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/series/[id]', params: { id: 's' } });
  await fireEvent.press(screen.getByLabelText('Abel'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/books/[id]', params: { id: 'b' } });
});
