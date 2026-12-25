import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import EditCollectionScreen from '@/app/collections/edit';
import HomeScreen from '@/app/(tabs)/index';

import { CollectionHeader } from './CollectionHeader';
import { CurrentCollectionProvider, useCollectionId } from './CurrentCollection';

let mockAll = [{ id: 'c', name: 'Mes BD', books: 12 }, { id: 'j', name: 'Collection de Jean', books: 0 }];
let mockParams: { id?: string } = {};
const mockRouter = { push: jest.fn(), navigate: jest.fn(), back: jest.fn() };
const mockCollections = {
  list: async () => mockAll, create: jest.fn(async () => 'n'), rename: jest.fn(async () => undefined), delete: jest.fn(async () => undefined),
  reorder: jest.fn(async () => undefined),
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
const mockUpdateState = { status: 'idle', phases: [], error: null };
let mockLast: string | null = null;
const mockSettings = { get: async () => mockLast, set: jest.fn(async () => undefined) };
const mockContainer = { collections: mockCollections, settings: mockSettings, updates: { getState: () => mockUpdateState, subscribe: () => () => undefined }, changes: { subscribe: () => () => undefined } };
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null }, useIsFocused: () => true, useLocalSearchParams: () => mockParams, useRouter: () => mockRouter,
  usePreventRemove: () => () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockLast = null;
});

it('liste les collections, ouvre celle touchée et modifie par le crayon', async () => {
  let current = '';
  const Probe = () => {
    current = useCollectionId();
    return null;
  };
  await render(<CurrentCollectionProvider><HomeScreen /><Probe /></CurrentCollectionProvider>);
  expect(screen.getByLabelText('Bulléo, mes collections à lire')).toBeOnTheScreen();
  await fireEvent.press(await screen.findByLabelText('Mes BD, 12 œuvres'));
  expect(current).toBe('c');
  expect(mockRouter.navigate).toHaveBeenLastCalledWith('/works');
  expect(mockSettings.set).toHaveBeenLastCalledWith('lastCollectionId', 'c');
  await fireEvent.press(screen.getByRole('button', { name: 'Paramètres' }));
  expect(mockRouter.push).toHaveBeenLastCalledWith('/settings');
  await fireEvent.press(screen.getByRole('button', { name: 'Modifier Collection de Jean' }));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/collections/edit', params: { id: 'j' } });
  await fireEvent.press(screen.getByRole('button', { name: 'Nouvelle collection' }));
  expect(mockRouter.push).toHaveBeenLastCalledWith('/collections/edit');
});

it('rouvre la dernière collection utilisée et en change par le menu, sans quitter l’onglet', async () => {
  mockLast = 'j';
  await render(<CurrentCollectionProvider><CollectionHeader /></CurrentCollectionProvider>);
  await fireEvent.press(await screen.findByLabelText('Collection Collection de Jean, changer'));
  await fireEvent.press(screen.getByLabelText('Mes BD (12)'));
  await screen.findByLabelText('Collection Mes BD, changer');
  screen.getByText('12 œuvres');
  expect(mockSettings.set).toHaveBeenCalledWith('lastCollectionId', 'c');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

it('ouvre la première collection si la dernière a été supprimée', async () => {
  mockLast = 'supprimée';
  await render(<CurrentCollectionProvider><CollectionHeader /></CurrentCollectionProvider>);
  await screen.findByLabelText('Collection Mes BD, changer');
});

it('change l’ordre en glissant après un appui long, ou par les actions d’accessibilité', async () => {
  await render(<CurrentCollectionProvider><HomeScreen /></CurrentCollectionProvider>);
  const first = await screen.findByLabelText('Mes BD, 12 œuvres');
  const second = screen.getByLabelText('Collection de Jean, 0 œuvre');
  // Le glissement est suivi par la liste entière, pas par la ligne.
  const list = screen.getByText(/^Pour changer l’ordre/);
  const at = (pageY: number) => ({ nativeEvent: { pageY } });
  for (const item of [first, second]) await fireEvent(item, 'layout', { nativeEvent: { layout: { height: 60 } } });
  // Sans appui long, glisser fait seulement défiler.
  await fireEvent(list, 'touchStart', at(100));
  await fireEvent(list, 'responderMove', at(170));
  await fireEvent(list, 'responderRelease', at(170));
  expect(mockCollections.reorder).not.toHaveBeenCalled();
  await fireEvent(list, 'touchStart', at(100));
  await fireEvent(first, 'longPress');
  await fireEvent(list, 'responderMove', at(170));
  await fireEvent(list, 'responderRelease', at(170));
  expect(mockCollections.reorder).toHaveBeenLastCalledWith(['j', 'c']);
  await fireEvent(second, 'accessibilityAction', { nativeEvent: { actionName: 'down' } });
  expect(mockCollections.reorder).toHaveBeenLastCalledWith(['c', 'j']);
});

it('crée une collection, nom obligatoire', async () => {
  await render(<EditCollectionScreen />);
  const save = () => fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await save();
  expect(await screen.findByText('Le nom est obligatoire.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Nom de la collection'), ' Mes livres ');
  await save();
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalledTimes(1));
  expect(mockCollections.create).toHaveBeenCalledWith('Mes livres');
  expect(screen.queryByText('Supprimer la collection')).toBeNull();
});

it('renomme, et ne supprime qu’une collection vide qui n’est pas la dernière', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => void buttons?.at(-1)?.onPress?.());
  const remove = () => fireEvent.press(screen.getByRole('button', { name: 'Supprimer la collection' }));
  mockParams = { id: 'c' };
  const full = await render(<EditCollectionScreen />);
  await fireEvent.changeText(await screen.findByLabelText('Nom de la collection'), 'Mes bédés');
  await remove();
  expect(mockCollections.delete).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(mockCollections.rename).toHaveBeenCalledWith('c', 'Mes bédés'));
  await full.unmount();

  mockParams = { id: 'j' };
  const empty = await render(<EditCollectionScreen />);
  await screen.findByText('Supprimer la collection');
  await remove();
  await waitFor(() => expect(mockCollections.delete).toHaveBeenCalledWith('j'));
  await empty.unmount();

  mockAll = [{ id: 'j', name: 'Collection de Jean', books: 0 }];
  await render(<EditCollectionScreen />);
  expect(await screen.findByText(/au moins une collection/)).toBeOnTheScreen();
  await remove();
  expect(mockCollections.delete).toHaveBeenCalledTimes(1);
  alert.mockRestore();
});
