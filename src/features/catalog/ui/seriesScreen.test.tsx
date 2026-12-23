import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import SeriesListScreen from '@/app/(tabs)/series';
import SeriesUpdateScreen from '@/app/series-update';
import SeriesBooksScreen from '@/app/series/[id]';

const mockSeries = { id: 's', name: 'Blacksad', books: 2, volumes: [1, 3], total: 7 as number | null, picture: null, cover: null };
const mockRouter = { push: jest.fn() };
const mockContainer = {
  catalog: {
    listSeries: async () => [mockSeries], getSeries: async () => mockSeries, seriesBooks: async () => [],
    replaceSeriesPicture: jest.fn(async () => undefined), setSeriesTotal: jest.fn(async () => undefined), addSeriesPicture: jest.fn(async () => undefined),
  },
  seriesLookup: async () => ({ total: 7, atLeast: false, pictureUri: 'file:///v.jpg' }),
  images: {},
  changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useLocalSearchParams: () => ({ id: 's' }), useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/services/images/camera', () => ({ takePhoto: async () => null, pickImage: async () => 'file:///choix.jpg' }));
beforeEach(() => {
  jest.clearAllMocks();
  mockSeries.total = 7;
});

it('affiche la part possédée, ou le nombre de livres si le total est inconnu', async () => {
  const { unmount } = await render(<SeriesListScreen />);
  await screen.findByText('2 albums sur 7 (28 %)');
  screen.getByText('Manque : 2, 4 à 7');
  await unmount();
  mockSeries.total = null;
  await render(<SeriesListScreen />);
  await screen.findByText('2 livres');
  screen.getByText('Manque : 2');
  expect(screen.queryByText(/sur/)).toBeNull();
});

it('change la vignette avec une image choisie', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => void buttons?.at(-1)?.onPress?.());
  await render(<SeriesBooksScreen />);
  await fireEvent.press(await screen.findByText('Changer la vignette'));
  await waitFor(() => expect(mockContainer.catalog.replaceSeriesPicture).toHaveBeenCalledWith('s', 'file:///choix.jpg'));
  alert.mockRestore();
});

it('met à jour les séries à l’ouverture et rend compte', async () => {
  await render(<SeriesUpdateScreen />);
  await screen.findByText('7 albums, vignette ajoutée');
  await screen.findByText('Recherche terminée : 1 sur 1, nombre d’albums trouvé pour 1');
  expect(mockContainer.catalog.setSeriesTotal).toHaveBeenCalledWith('s', 7);
  expect(mockContainer.catalog.addSeriesPicture).toHaveBeenCalledWith('s', 'file:///v.jpg');
});
