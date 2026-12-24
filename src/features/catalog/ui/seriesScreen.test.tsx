import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import SeriesListScreen from '@/app/(tabs)/series';
import SeriesUpdateScreen from '@/app/series-update';
import SeriesBooksScreen from '@/app/series/[id]';

const mockSeries = { id: 's', name: 'Blacksad', books: 2, volumes: [1, 3], total: 7 as number | null, totalIsManual: false, wikipediaUrl: null as string | null, picture: null, cover: null };
const mockRouter = { push: jest.fn(), dismissTo: jest.fn() };
const mockContainer = {
  catalog: {
    listSeries: jest.fn(async (_collectionId?: string) => [mockSeries]), getSeries: async () => mockSeries, seriesBooks: async () => [],
    replaceSeriesPicture: jest.fn(async () => undefined), setSeriesFacts: jest.fn(async () => undefined), setManualTotal: jest.fn(async () => undefined), addSeriesPicture: jest.fn(async () => undefined),
  },
  seriesLookup: async () => ({ total: 7, atLeast: false, wikipediaUrl: 'https://w', pictureUri: 'file:///v.jpg' }),
  collections: { get: async () => ({ id: 'c', name: 'Mes BD', books: 2 }) },
  images: {},
  changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/features/collections/CurrentCollection', () => ({ useCollectionId: () => 'c' }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useLocalSearchParams: () => ({ id: 's' }), useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/services/images/camera', () => ({ takePhoto: async () => null, pickImage: async () => 'file:///choix.jpg' }));
beforeEach(() => {
  jest.clearAllMocks();
  mockSeries.total = 7;
  mockSeries.wikipediaUrl = null;
});

it('affiche la part possédée, ou le nombre d’œuvres si le total est inconnu', async () => {
  const { unmount } = await render(<SeriesListScreen />);
  await screen.findByText('2 albums sur 7 (28 %)');
  screen.getByText('Manque : 2, 4 à 7');
  expect(mockContainer.catalog.listSeries).toHaveBeenCalledWith('c');
  await fireEvent.press(await screen.findByText('Mes BD'));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/');
  await unmount();
  mockSeries.total = null;
  await render(<SeriesListScreen />);
  await screen.findByText('2 œuvres');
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
  expect(mockContainer.catalog.setSeriesFacts).toHaveBeenCalledWith('s', { total: 7, wikipediaUrl: 'https://w' });
  expect(mockContainer.catalog.addSeriesPicture).toHaveBeenCalledWith('s', 'file:///v.jpg');
});

it('corrige le nombre d’albums, et refuse un texte qui n’est pas un nombre', async () => {
  await render(<SeriesBooksScreen />);
  await fireEvent.press(await screen.findByText('Corriger le nombre d’albums'));
  const field = screen.getByLabelText('Nombre d’albums parus');
  expect(field.props.value).toBe('7');
  await fireEvent.changeText(field, '0');
  await fireEvent.press(screen.getByText('Enregistrer le nombre'));
  screen.getByText('Nombre attendu : par exemple 24.');
  expect(mockContainer.catalog.setManualTotal).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Nombre d’albums parus'), '24');
  await fireEvent.press(screen.getByText('Enregistrer le nombre'));
  await waitFor(() => expect(mockContainer.catalog.setManualTotal).toHaveBeenCalledWith('s', 24));
  await fireEvent.press(await screen.findByText('Corriger le nombre d’albums'));
  await fireEvent.changeText(screen.getByLabelText('Nombre d’albums parus'), '');
  await fireEvent.press(screen.getByText('Enregistrer le nombre'));
  await waitFor(() => expect(mockContainer.catalog.setManualTotal).toHaveBeenLastCalledWith('s', null));
});

it('ouvre l’article de la série, ou une recherche s’il est inconnu', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const { unmount } = await render(<SeriesBooksScreen />);
  await fireEvent.press(await screen.findByText('Chercher sur Wikipédia'));
  expect(openURL).toHaveBeenLastCalledWith('https://fr.wikipedia.org/w/index.php?search=Blacksad%20bande%20dessin%C3%A9e');
  await unmount();
  mockSeries.wikipediaUrl = 'https://fr.wikipedia.org/wiki/Blacksad';
  await render(<SeriesBooksScreen />);
  await fireEvent.press(await screen.findByText('Voir la page Wikipédia'));
  expect(openURL).toHaveBeenLastCalledWith('https://fr.wikipedia.org/wiki/Blacksad');
  openURL.mockRestore();
});
