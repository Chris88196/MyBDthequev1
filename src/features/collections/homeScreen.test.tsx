import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import EditCollectionScreen from '@/app/collections/edit';
import HomeScreen from '@/app/index';

import { CurrentCollectionProvider, useCollectionId } from './CurrentCollection';

let mockAll = [{ id: 'c', name: 'Mes BD', books: 12 }, { id: 'j', name: 'Collection de Jean', books: 0 }];
let mockParams: { id?: string } = {};
const mockRouter = { push: jest.fn(), back: jest.fn() };
const mockCollections = {
  list: async () => mockAll, create: jest.fn(async () => 'n'), rename: jest.fn(async () => undefined), delete: jest.fn(async () => undefined),
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
const mockContainer = { collections: mockCollections, changes: { subscribe: () => () => undefined } };
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null }, useIsFocused: () => true, useLocalSearchParams: () => mockParams, useRouter: () => mockRouter,
  usePreventRemove: () => () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

it('liste les collections, ouvre celle touchée et modifie par appui long', async () => {
  let current = '';
  const Probe = () => {
    current = useCollectionId();
    return null;
  };
  await render(<CurrentCollectionProvider><HomeScreen /><Probe /></CurrentCollectionProvider>);
  expect(screen.getByLabelText('Bulléo, mes collections à lire')).toBeOnTheScreen();
  await fireEvent.press(await screen.findByLabelText('Mes BD, 12 œuvres'));
  expect(current).toBe('c');
  expect(mockRouter.push).toHaveBeenLastCalledWith('/works');
  await fireEvent(screen.getByLabelText('Collection de Jean, 0 œuvre'), 'longPress');
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/collections/edit', params: { id: 'j' } });
  await fireEvent.press(screen.getByRole('button', { name: '+ Nouvelle collection' }));
  expect(mockRouter.push).toHaveBeenLastCalledWith('/collections/edit');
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
