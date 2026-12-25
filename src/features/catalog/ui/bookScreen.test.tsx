import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import BookScreen from '@/app/books/[id]/index';

const mockBook = { id: 'a', collectionId: 'c', collection: 'Mes BD', title: 'Âme rouge', series: null, volume: null, authors: [], publisher: null, year: null, isbn: null, summary: null as string | null, rating: null as number | null, lastSyncedAt: null as string | null, syncFailed: false };
let mockCover: object | null;
let mockParams: { id: string; added?: string };
const mockRouter = { push: jest.fn(), dismissTo: jest.fn(), back: jest.fn() };
let mockLines: number | null = null;
const mockContainer = {
  settings: { get: async () => mockLines },
  catalog: { get: async () => ({ ...mockBook, cover: mockCover }), setRating: jest.fn(async () => undefined), delete: jest.fn(async (_id: string) => undefined) },
  images: { uri: () => 'file:///couverture.jpg' },
  changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null }, useLocalSearchParams: () => mockParams, useRouter: () => mockRouter,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 'a' };
  mockCover = null;
  mockBook.rating = null;
  mockBook.summary = null;
  mockLines = null;
});

it('ouvre la couverture en plein écran', async () => {
  mockCover = { id: 'i', relativePath: 'covers/i.jpg' };
  await render(<BookScreen />);
  await fireEvent.press(await screen.findByLabelText('Agrandir la couverture'));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/cover', params: { uri: 'file:///couverture.jpg' } });
});

it('n’agrandit rien sans couverture', async () => {
  await render(<BookScreen />);
  await fireEvent.press(await screen.findByLabelText('Agrandir la couverture'));
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it('propose un autre ajout seulement après un enregistrement', async () => {
  const { unmount } = await render(<BookScreen />);
  await screen.findByText('Modifier');
  expect(screen.queryByText('Ajouter une autre œuvre')).toBeNull();
  await unmount();
  mockParams = { id: 'a', added: 'oui' };
  await render(<BookScreen />);
  await screen.findByText('Ajouter une autre œuvre');
  expect(screen.getAllByRole('button').at(-1)).toHaveTextContent('Ajouter une autre œuvre');
  await fireEvent.press(screen.getByText('Ajouter une autre œuvre'));
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/add');
});

it('note l’œuvre, puis met zéro en touchant la même étoile, ou efface la note', async () => {
  const { unmount } = await render(<BookScreen />);
  await screen.findByText('Pas encore notée');
  expect(screen.queryByText('Effacer la note')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Noter 4 sur 5'));
  expect(mockContainer.catalog.setRating).toHaveBeenLastCalledWith('a', 4);
  await unmount();
  mockBook.rating = 4;
  await render(<BookScreen />);
  await screen.findByText('4 étoiles sur 5');
  expect(screen.getAllByText('★')).toHaveLength(4);
  await fireEvent.press(screen.getByLabelText('Noter 4 sur 5'));
  expect(mockContainer.catalog.setRating).toHaveBeenLastCalledWith('a', 0);
  await fireEvent.press(screen.getByText('Effacer la note'));
  expect(mockContainer.catalog.setRating).toHaveBeenLastCalledWith('a', null);
});

const measured = (count: number) =>
  fireEvent(screen.getByTestId('mesure', { includeHiddenElements: true }), 'textLayout', { nativeEvent: { lines: Array(count).fill({}) } });

it('coupe un long résumé à dix lignes, et l’ouvre d’un appui', async () => {
  mockBook.summary = 'Un long résumé';
  await render(<BookScreen />);
  await screen.findByText('Un long résumé');
  await measured(10);
  expect(screen.queryByText('Lire la suite')).toBeNull();
  await measured(11);
  expect(screen.getByText('Un long résumé').props.numberOfLines).toBe(10);
  await fireEvent.press(screen.getByText('Lire la suite'));
  expect(screen.getByText('Un long résumé').props.numberOfLines).toBeUndefined();
  await fireEvent.press(screen.getByText('Réduire'));
  expect(screen.getByText('Un long résumé').props.numberOfLines).toBe(10);
});

it('affiche tout le résumé si les Paramètres le demandent', async () => {
  mockBook.summary = 'Un long résumé';
  mockLines = 0;
  await render(<BookScreen />);
  await screen.findByText('Un long résumé');
  await measured(40);
  expect(screen.getByText('Un long résumé').props.numberOfLines).toBeUndefined();
  expect(screen.queryByText('Lire la suite')).toBeNull();
});

it.each([
  [null, false, 'Jamais synchronisée'],
  ['2026-12-05T12:00:00.000Z', false, 'Synchronisée le 05/12/2026'],
  [null, true, 'Synchronisation KO : une source n’a pas répondu'],
  ['2026-12-05T12:00:00.000Z', true, 'Synchronisation KO : une source n’a pas répondu (réussie le 05/12/2026)'],
])('dit où en est la synchronisation (%s, échec : %s)', async (lastSyncedAt, syncFailed, text) => {
  Object.assign(mockBook, { lastSyncedAt, syncFailed });
  await render(<BookScreen />);
  await screen.findByText(text);
});

it('supprime par la poubelle, après confirmation', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  await render(<BookScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Supprimer' }));
  expect(alert.mock.calls[0]![0]).toBe('Supprimer cette œuvre ?');
  expect(mockContainer.catalog.delete).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls[0]![2]![1]!.onPress!());
  expect(mockContainer.catalog.delete).toHaveBeenCalledWith('a');
  expect(mockRouter.back).toHaveBeenCalled();
  alert.mockRestore();
});
