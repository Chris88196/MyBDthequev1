import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import WorksScreen from '@/app/(tabs)/works';

const base = { series: null, volume: null, authors: null, publisher: null, year: null, rating: null, cover: null };
const mockItems = [{ ...base, id: 's', title: 'Blacksad', authors: 'Juan Díaz Canales', grouped: 3 }, { ...base, id: 'b', title: 'Abel', grouped: null }];
const mockPush = jest.fn();
const mockSaved: Record<string, unknown> = {};
const mockContainer = {
  catalog: { list: jest.fn(async (_query: object, _offset: number, _limit: number) => mockItems), sections: async () => [{ label: 'A', count: 1 }, { label: 'B', count: 1 }] },
  settings: { get: async (key: string) => mockSaved[key] ?? null, set: jest.fn(async () => undefined) },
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
beforeEach(() => jest.clearAllMocks());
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
  await screen.findByText('(Juan Díaz Canales)');
  await fireEvent.press(await screen.findByLabelText('Série Blacksad, 3 œuvres'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/series/[id]', params: { id: 's' } });
  await fireEvent.press(screen.getByLabelText('Abel'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/books/[id]', params: { id: 'b' } });
  // Barre d'accès rapide : une lettre présente mène à sa section, une absente ne fait rien.
  expect(screen.getAllByRole('header').map((title) => title.props.children)).toEqual(['A', 'B']);
  const calls = mockContainer.catalog.list.mock.calls.length;
  await fireEvent(screen.getByLabelText('Aller à C'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  expect(mockContainer.catalog.list).toHaveBeenCalledTimes(calls);
  await fireEvent(screen.getByLabelText('Aller à B'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  await waitFor(() => expect(mockContainer.catalog.list.mock.calls.at(-1)!.slice(1)).toEqual([1, 60]));
});

it('réunit les séries pour le tri par série, sans changer le choix habituel', async () => {
  await render(<WorksScreen />);
  const lastQuery = () => mockContainer.catalog.list.mock.calls.at(-1)![0];
  const sortBy = async (from: string, to: string) => {
    await fireEvent.press(screen.getByLabelText(`Trier par ${from}, changer`));
    await fireEvent.press(screen.getByLabelText(to));
  };
  await sortBy('titre', 'Série');
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'SERIES', collapsed: true }));
  await fireEvent.press(screen.getByLabelText('Réunir les séries'));
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'SERIES', collapsed: false }));
  await sortBy('série', 'Note');
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'RATING', collapsed: false }));
  await sortBy('note', 'Série');
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'SERIES', collapsed: true }));
  expect(mockContainer.settings.set).not.toHaveBeenCalled();
  expect(screen.queryByText('(Juan Díaz Canales)')).toBeNull();
});

it('suit la hauteur de barre choisie dans les Paramètres', async () => {
  const height = () => StyleSheet.flatten(screen.getByLabelText('Rechercher').props.style).minHeight;
  const { unmount } = await render(<WorksScreen />);
  await screen.findByLabelText('Abel');
  expect(height()).toBe(34);
  await unmount();
  mockSaved.barHeight = 'wide';
  await render(<WorksScreen />);
  await waitFor(() => expect(height()).toBe(44));
  delete mockSaved.barHeight;
});
