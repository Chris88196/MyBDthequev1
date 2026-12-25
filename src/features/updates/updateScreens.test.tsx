import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import BooksUpdateScreen from '@/app/books-update';
import UpdatesScreen from '@/app/updates';
import { createChangeSignal } from '@/utils/changeSignal';

import { UpdateBanner } from './UpdateBanner';
import type { UpdateState } from './updater';
import { UpdateSettings } from './UpdateSettings';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockSignal = createChangeSignal();
let mockState: UpdateState;
const mockUpdates = {
  start: jest.fn(), stop: jest.fn(), resume: jest.fn(), retry: jest.fn(), getState: () => mockState, subscribe: mockSignal.subscribe,
};
const mockContainer = {
  updates: mockUpdates, changes: { subscribe: () => () => undefined },
  catalog: { listIncomplete: jest.fn(async (ids: string[]) => (ids.includes('c') ? ['b'] : [])) },
  collections: { list: async () => [{ id: 'c', name: 'Mes BD', books: 2 }, { id: 'j', name: 'Jean', books: 1 }] },
  settings: { get: async () => null, set: jest.fn(async () => undefined) }, saveContact: jest.fn(async () => undefined),
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
const show = (state: Partial<UpdateState>) => {
  mockState = { ...mockState, ...state };
  mockSignal.emit();
};
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
beforeEach(() => {
  jest.clearAllMocks();
  mockState = { status: 'idle', phases: [], error: null };
});

it('suit la mise à jour, l’arrête, la reprend et relance les échecs', async () => {
  const phase = { id: 'm', kind: 'series' as const, total: 9, done: 2, reports: [
    { id: 'a', title: 'Astérix', outcome: 'updated' as const, text: '40 albums, vignette ajoutée', gained: true },
    { id: 'b', title: 'Bone', outcome: 'retry' as const, text: 'Une source n’a pas répondu' },
  ] };
  mockState = { status: 'running', phases: [phase], error: null };
  await render(<><UpdateBanner /><UpdatesScreen /></>);
  screen.getByText('Mise à jour des séries : 2 sur 9');
  screen.getByText('Séries : 2 sur 9, 1 complétée');
  screen.getByText('40 albums, vignette ajoutée');
  await press('Arrêter');
  expect(mockUpdates.stop).toHaveBeenCalled();
  await act(async () => show({ status: 'stopped' }));
  expect(screen.queryByText('Mise à jour des séries : 2 sur 9')).toBeNull();
  await press('Reprendre');
  expect(mockUpdates.resume).toHaveBeenCalled();
  await act(async () => show({ status: 'done' }));
  await press('Réessayer sans réponse (1)');
  expect(mockUpdates.retry).toHaveBeenCalled();
});

it('demande les collections avant de compléter les œuvres', async () => {
  await render(<BooksUpdateScreen />);
  await fireEvent.press(await screen.findByLabelText('Mes BD (2)'));
  await press('Lancer la mise à jour');
  await screen.findByText('Toutes ces œuvres sont complètes.');
  expect(mockUpdates.start).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('Mes BD (2)'));
  await press('Lancer la mise à jour');
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/updates'));
  expect(mockContainer.catalog.listIncomplete).toHaveBeenLastCalledWith(['c', 'j']);
  expect(mockUpdates.start).toHaveBeenCalledWith([{ kind: 'books', ids: ['b'] }]);
});

it('règle les mises à jour après import et l’adresse de contact', async () => {
  await render(<UpdateSettings />);
  const no = await screen.findByLabelText('Compléter les œuvres après un import : Non');
  expect(screen.getByLabelText('Compléter les œuvres après un import : Oui').props.accessibilityState.selected).toBe(true);
  await fireEvent.press(no);
  expect(mockContainer.settings.set).toHaveBeenCalledWith('updateBooksAfterImport', false);
  const field = screen.getByLabelText('E-mail');
  await fireEvent.changeText(field, 'pas une adresse');
  await press('Enregistrer l’adresse');
  expect(await screen.findByText('Adresse incorrecte.')).toBeOnTheScreen();
  await fireEvent.changeText(field, ' moi@example.org ');
  await press('Enregistrer l’adresse');
  await waitFor(() => expect(mockContainer.saveContact).toHaveBeenCalledWith('moi@example.org'));
  await press('Mettre à jour les séries');
  expect(mockUpdates.start).toHaveBeenCalledWith([{ kind: 'series' }]);
});

it('retient deux réglages touchés coup sur coup, et rouvre le dernier résultat', async () => {
  mockState = { status: 'done', phases: [{ id: 'm', kind: 'books', total: 1, done: 1, reports: [] }], error: null };
  const waiting: (() => void)[] = [];
  mockContainer.settings.set.mockImplementation(() => new Promise<undefined>((resolve) => waiting.push(() => resolve(undefined))));
  await render(<UpdateSettings />);
  const labels = ['Compléter les œuvres après un import : Non', 'Mettre à jour les séries après un import : Non'];
  await screen.findByLabelText(labels[0]!);
  await act(async () => {
    const choices = labels.map((label) => screen.getByLabelText(label));
    const presses = choices.map((choice) => fireEvent.press(choice));
    while (waiting.length < 2) await Promise.resolve();
    waiting.forEach((finish) => finish());
    await Promise.all(presses);
  });
  expect(labels.map((label) => screen.getByLabelText(label).props.accessibilityState.selected)).toEqual([true, true]);
  await press('Résultat de la dernière mise à jour');
  expect(mockRouter.push).toHaveBeenCalledWith('/updates');
});
