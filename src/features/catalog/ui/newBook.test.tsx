import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import NewBookScreen from '@/app/books/new';

const mockCatalog = {
  create: jest.fn(async (_book: unknown, _cover: unknown) => 'nouvel-id'),
  findByIsbn: jest.fn(async () => []),
  suggest: jest.fn(async () => ['Juanjo Guarnido']),
};
const mockReplace = jest.fn();
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => ({ catalog: mockCatalog, images: {} }) }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  usePreventRemove: () => () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => jest.clearAllMocks());
const save = async () => fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));

it('refuse un titre vide et un ISBN faux', async () => {
  await render(<NewBookScreen />);
  await fireEvent.changeText(screen.getByLabelText('ISBN'), '9782205059251');
  await save();
  expect(await screen.findByText('Le titre est obligatoire.')).toBeOnTheScreen();
  expect(screen.getByText('À corriger :\nLe titre est obligatoire.\nISBN incorrect : vérifiez les chiffres.')).toBeOnTheScreen();
  expect(mockCatalog.create).not.toHaveBeenCalled();
});

it('complète le dernier auteur, enregistre puis ouvre la fiche', async () => {
  await render(<NewBookScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await fireEvent.changeText(screen.getByLabelText('Auteur'), 'Canales, guar');
  await fireEvent.press(await screen.findByText('Canales, Juanjo Guarnido'));
  await fireEvent.changeText(screen.getByLabelText('Année de parution'), '2005');
  await save();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/books/[id]', params: { id: 'nouvel-id' } }));
  expect(mockCatalog.create).toHaveBeenCalledWith(
    { title: 'Âme rouge', authors: ['Canales', 'Juanjo Guarnido'], publisher: null, year: 2005, isbn: null, summary: null },
    null,
  );
});

it('affiche l’échec et garde la saisie', async () => {
  mockCatalog.create.mockRejectedValueOnce(new Error('disque plein'));
  await render(<NewBookScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await save();
  expect(await screen.findByText('Enregistrement impossible : disque plein')).toBeOnTheScreen();
  expect(screen.getByLabelText('Titre').props.value).toBe('Âme rouge');
});
