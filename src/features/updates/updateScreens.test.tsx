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
  syncedSince: async () => '2026-01-01', updates: mockUpdates, changes: { subscribe: () => () => undefined },
  catalog: { listIncomplete: jest.fn(async (_since: string | null) => [{ id: 'b', collectionId: 'c' }]) },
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

it('ne synchronise que les collections touchées', async () => {
  mockContainer.catalog.listIncomplete.mockResolvedValueOnce([{ id: 'b', collectionId: 'c' }, { id: 'x', collectionId: 'c' }, { id: 'y', collectionId: 'j' }]);
  await render(<BooksUpdateScreen />);
  const mine = await screen.findByLabelText('Mes BD (2)');
  expect(mine.props.accessibilityState.selected).toBe(false);
  expect(screen.getByRole('button', { name: 'Choisissez une collection' })).toBeDisabled();
  await fireEvent.press(mine);
  screen.getByText('✓ Mes BD (2)');
  screen.getByText('Jean (1)');
  await press('Mettre à jour 2 œuvres');
  expect(mockContainer.catalog.listIncomplete).toHaveBeenLastCalledWith('2026-01-01');
  expect(mockUpdates.start).toHaveBeenCalledWith([{ kind: 'books', ids: ['b', 'x'] }]);
  expect(mockRouter.replace).toHaveBeenCalledWith('/updates');
});

it('choisit d’office une collection unique, et dit quand il n’y a rien à faire', async () => {
  const { list } = mockContainer.collections;
  mockContainer.collections.list = async () => [{ id: 'c', name: 'Mes BD', books: 2 }];
  const { unmount } = await render(<BooksUpdateScreen />);
  await screen.findByText('✓ Mes BD (1)');
  screen.getByRole('button', { name: 'Mettre à jour 1 œuvre' });
  await unmount();
  mockContainer.collections.list = list;
  await render(<BooksUpdateScreen />);
  await fireEvent.press(await screen.findByLabelText('Jean (0)'));
  expect(screen.getByRole('button', { name: 'Rien à mettre à jour' })).toBeDisabled();
});

it('règle le rythme et le délai, et refuse un délai faux', async () => {
  await render(<UpdateSettings />);
  expect((await screen.findByLabelText('Rythme : Normal')).props.accessibilityState.selected).toBe(true);
  await fireEvent.press(screen.getByLabelText('Rythme : Rapide'));
  expect(mockContainer.settings.set).toHaveBeenLastCalledWith('syncRhythm', 'fast');
  const days = screen.getByLabelText('Ne pas refaire avant (en jours)');
  expect(days.props.value).toBe('30');
  await fireEvent.changeText(days, '');
  screen.getByText('Nombre attendu : de 0 à 999.');
  expect(mockContainer.settings.set).toHaveBeenCalledTimes(1);
  await fireEvent.changeText(days, '7');
  expect(mockContainer.settings.set).toHaveBeenLastCalledWith('syncDays', 7);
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
