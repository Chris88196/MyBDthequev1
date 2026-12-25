import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Keyboard, Share } from 'react-native';

import RecoScreen from '@/app/(tabs)/reco';
import { takeAddRequest } from '@/features/catalog/addRequest';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockClipboard = jest.fn();
const mockSaved: Record<string, unknown> = {};
const mockFound = {
  isbn: '9782756095042', isbns: ['9782756095042'], title: 'Fondu au noir', series: null, volume: null, authors: ['Ed Brubaker'],
  publisher: null, year: 2017, coverUrls: [],
};
const mockContainer = {
  textSearch: jest.fn(),
  catalog: {
    list: jest.fn(async () => [{ title: 'Âme rouge', series: 'Blacksad', volume: 3, authors: 'Juan Díaz Canales', rating: 5 }]),
    findByIsbn: async () => [],
  },
  settings: {
    get: async (key: string) => mockSaved[key] ?? null,
    set: async (key: string, value: unknown) => void (mockSaved[key] = value),
  },
  changes: { subscribe: () => () => undefined },
};
let mockCollection = 'c1';
jest.mock('expo-clipboard', () => ({ getStringAsync: () => mockClipboard() }));
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/features/collections/CurrentCollection', () => ({ useCollectionId: () => mockCollection }));
jest.mock('@/features/collections/CollectionHeader', () => ({ CollectionHeader: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, navigate: mockNavigate }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const ANSWER = `Fondu au noir | - | Ed Brubaker | Hollywood en 1948.
Casseurs d’os | - | Ellis Peters | Un moine enquête.
Arctic-Nation | Blacksad | Juan Díaz Canales | Déjà possédé.`;
const FIELD = 'Qu’aimeriez-vous lire ? (facultatif)';

beforeEach(() => {
  jest.clearAllMocks();
  mockCollection = 'c1';
  Object.keys(mockSaved).forEach((key) => delete mockSaved[key]);
  mockContainer.textSearch.mockImplementation(async (text: string) => ({ results: /fondu/i.test(text) ? [mockFound] : [], incomplete: false }));
  mockClipboard.mockResolvedValue(ANSWER);
});
const paste = async () => {
  await render(<RecoScreen />);
  await fireEvent.press(await screen.findByRole('button', { name: '2. Coller la réponse' }));
};

it('partage la demande avec la collection, et garde la saisie', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await render(<RecoScreen />);
  await fireEvent.changeText(await screen.findByLabelText(FIELD), 'un polar');
  await fireEvent.press(screen.getByRole('button', { name: '1. Demander à votre IA' }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(share.mock.calls[0]![0]).toMatchObject({ message: expect.stringMatching(/un polar[^]*Série Blacksad .*tome 3, note 5\/5/) });
  expect(mockSaved['reco:c1']).toMatchObject({ pitch: 'un polar' });
});

it('vérifie les propositions, retire celles déjà possédées et ouvre la fiche', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await paste();
  expect(dismiss).toHaveBeenCalled();
  await screen.findByText(/Introuvable dans les catalogues/);
  expect(screen.getByText('Une proposition retirée : vous l’avez déjà.')).toBeOnTheScreen();
  expect(screen.queryByText('Arctic-Nation')).toBeNull();
  await fireEvent.press(screen.getByText('Fondu au noir'));
  expect(mockNavigate).toHaveBeenCalledWith('/add');
  expect(takeAddRequest()).toBe('9782756095042');
  await fireEvent.press(screen.getByText('Casseurs d’os'));
  expect(mockPush.mock.calls).toEqual([
    [{ pathname: '/search', params: { text: 'Casseurs d’os Ellis Peters' } }],
  ]);
});

it('explique un texte copié sans proposition et garde les précédentes', async () => {
  await paste();
  await screen.findByText('Fondu au noir');
  mockClipboard.mockResolvedValue('bonjour');
  await fireEvent.press(screen.getByRole('button', { name: '2. Coller la réponse' }));
  await screen.findByText(/^Aucune proposition dans le texte copié/);
  expect(screen.getByText('Fondu au noir')).toBeOnTheScreen();
});

it('retrouve les propositions au retour et finit la vérification interrompue', async () => {
  mockContainer.textSearch.mockReturnValue(new Promise(() => undefined));
  await paste();
  await screen.findAllByText('Vérification en cours…');
  await screen.unmount();
  mockContainer.textSearch.mockResolvedValue({ results: [mockFound], incomplete: false });
  await render(<RecoScreen />);
  await screen.findByText('Fondu au noir');
  await waitFor(() => expect(screen.queryByText('Vérification en cours…')).toBeNull());
});

it('permet de réessayer un catalogue muet', async () => {
  mockContainer.textSearch.mockRejectedValue(new Error('panne'));
  await paste();
  await waitFor(() => expect(screen.getAllByText('Un catalogue n’a pas répondu.')).toHaveLength(2));
  mockContainer.textSearch.mockResolvedValue({ results: [mockFound], incomplete: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer les catalogues' }));
  await waitFor(() => expect(screen.queryByText('Un catalogue n’a pas répondu.')).toBeNull());
});

it('garde les propositions de chaque collection à part', async () => {
  await paste();
  await screen.findByText(/Introuvable dans les catalogues/);
  mockCollection = 'c2';
  await act(async () => void (await screen.rerender(<RecoScreen />)));
  await waitFor(() => expect(screen.queryByText('Fondu au noir')).toBeNull());
  mockCollection = 'c1';
  await act(async () => void (await screen.rerender(<RecoScreen />)));
  await screen.findByText('Fondu au noir');
});
