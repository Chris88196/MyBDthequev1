import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import TransferScreen from '@/app/collections/transfer';

import { writeWorks } from './format';

const mockWork = { title: 'Âme rouge', series: null, volume: null, authors: [], publisher: null, year: null, isbn: null, summary: null, rating: 4 };
let mockStored = [mockWork];
const mockAddAll = jest.fn(async () => undefined);
const mockContainer = {
  collections: { list: async () => [{ id: 'c', name: 'Mes BD', books: 1 }] }, catalog: { readAll: async () => mockStored, addAll: mockAddAll },
  changes: { subscribe: () => () => undefined },
};
const mockShare = jest.fn(async (..._args: unknown[]) => undefined);
const mockPick = jest.fn();
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/services/files/transferFiles', () => ({
  shareTextFile: (...args: unknown[]) => mockShare(...args), pickTextFile: () => mockPick(),
}));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: 'c' }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
beforeEach(() => {
  jest.clearAllMocks();
  mockStored = [mockWork];
});

it('exporte dans le format choisi, sauf une collection vide', async () => {
  await render(<TransferScreen />);
  await fireEvent.press(await screen.findByLabelText('Format : JSON'));
  await fireEvent.press(screen.getByRole('button', { name: 'Exporter' }));
  await waitFor(() =>
    expect(mockShare).toHaveBeenCalledWith(expect.stringMatching(/^Mes BD .*\.json$/), writeWorks('json', 'Mes BD', [mockWork]), 'application/json'),
  );
  mockStored = [];
  await fireEvent.press(screen.getByRole('button', { name: 'Exporter' }));
  expect(await screen.findByText(/rien à exporter/)).toBeOnTheScreen();
  expect(mockShare).toHaveBeenCalledTimes(1);
});

it('résume le fichier, et n’ajoute les œuvres qu’après accord', async () => {
  const added = { ...mockWork, title: 'Nouvelle' };
  mockPick.mockResolvedValue({ name: 'a.csv', content: writeWorks('csv', 'x', [mockWork, added, { ...added, title: '' }]) });
  await render(<TransferScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Choisir un fichier' }));
  expect(await screen.findByText('1 œuvre à ajouter')).toBeOnTheScreen();
  expect(screen.getByText('1 doublon ignoré')).toBeOnTheScreen();
  expect(screen.getByText(/^1 œuvre illisible[^]*Ligne 4 : Le titre est obligatoire/)).toBeOnTheScreen();
  expect(mockAddAll).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Ajouter 1 œuvre' }));
  expect(await screen.findByText(/^1 œuvre ajoutée/)).toBeOnTheScreen();
  expect(mockAddAll).toHaveBeenCalledWith('c', [added]);
});

it('explique un mauvais fichier et ne fait rien si l’on annule', async () => {
  mockPick.mockResolvedValueOnce(null).mockResolvedValueOnce({ name: 'a.txt', content: 'bonjour' });
  await render(<TransferScreen />);
  const pick = async () => fireEvent.press(await screen.findByRole('button', { name: 'Choisir un fichier' }));
  await pick();
  expect(screen.queryByText(/à ajouter/)).toBeNull();
  await pick();
  expect(await screen.findByText(/pas un export de Bulleo/)).toBeOnTheScreen();
});
