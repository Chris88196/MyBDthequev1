import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SettingsScreen from '@/app/settings';
import SearchScreen from '@/app/search';
import { takeAddRequest } from '@/features/catalog/addRequest';

const mockResult = {
  isbn: '9782205059250', isbns: ['9782205059250', '9782205055641'], title: 'Âme rouge', series: 'Blacksad', volume: 3,
  authors: ['Juan Díaz Canales'], publisher: 'Dargaud', year: 2006, coverUrls: [],
};
const mockDismissTo = jest.fn();
const mockSaved: Record<string, unknown> = {};
const mockUpdateState = { status: 'idle', phases: [], error: null };
const mockContainer = {
  updates: { getState: () => mockUpdateState, subscribe: () => () => undefined },
  textSearch: jest.fn(async (_text: string, _options: object, _onProgress: unknown): Promise<object> => ({ results: [mockResult], incomplete: false })),
  catalog: { findByIsbn: async (isbn: string) => (isbn === '9782205055641' ? [{ collection: 'Mes BD' }] : []) },
  settings: {
    get: async (key: string) => mockSaved[key] ?? null,
    set: jest.fn(async (key: string, value: unknown) => void (mockSaved[key] = value)),
  },
  images: {}, changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer, applyTheme: () => undefined }));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ text: 'blacksad 3' }), useRouter: () => ({ dismissTo: mockDismissTo }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

it('propose les œuvres, signale celles déjà possédées et ouvre la fiche par ISBN', async () => {
  await render(<SearchScreen />);
  await screen.findByText('Déjà dans « Mes BD »');
  expect(screen.getByText('Blacksad, tome 3')).toBeOnTheScreen();
  expect(mockContainer.textSearch).toHaveBeenCalledWith('blacksad 3', { limit: 10, editions: 'all', frenchOnly: true }, expect.any(Function));
  await fireEvent.press(screen.getByText('Âme rouge'));
  expect(mockDismissTo).toHaveBeenCalledWith('/add');
  expect(takeAddRequest()).toBe('9782205059250');
  expect(takeAddRequest()).toBeNull();
});

it('explique une panne et permet de réessayer', async () => {
  mockContainer.textSearch.mockRejectedValueOnce(new Error('Recherche impossible')).mockResolvedValueOnce({ results: [], incomplete: false });
  await render(<SearchScreen />);
  await screen.findByText('Recherche impossible');
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
  await screen.findByText(/Aucune œuvre trouvée/);
});

it('applique les réglages de recherche', async () => {
  const { unmount } = await render(<SettingsScreen />);
  await fireEvent.press(await screen.findByLabelText('Nombre de résultats : 20'));
  await fireEvent.press(screen.getByLabelText('Éditions d’une même œuvre : La plus récente'));
  await fireEvent.press(screen.getByLabelText('Langue des livres : Toutes'));
  await waitFor(() => expect(mockSaved).toEqual({ searchLimit: 20, searchEditions: 'latest', searchLanguage: 'all' }));
  await unmount();
  await render(<SearchScreen />);
  await waitFor(() => expect(mockContainer.textSearch).toHaveBeenLastCalledWith(
    'blacksad 3', { limit: 20, editions: 'latest', frenchOnly: false }, expect.any(Function)));
});
