import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import NewBookScreen from '@/app/books/new';

const mockCatalog = {
  create: jest.fn(async (_book: unknown, _cover: unknown) => 'nouvel-id'),
  findByIsbn: jest.fn(async (): Promise<object[]> => []),
  suggest: jest.fn(async () => ['Juanjo Guarnido']),
};
const mockReplace = jest.fn();
const mockLookup = jest.fn();
let mockParams: { isbn?: string } = {};
// Objet unique, comme dans l'application : useQuery relit ses données quand ces fonctions changent.
const mockContainer = {
  catalog: mockCatalog, lookup: { findByIsbn: mockLookup }, images: {},
  collections: { list: async () => [{ id: 'c', name: 'Mes BD', books: 0 }] }, changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/features/collections/CurrentCollection', () => ({ useCollectionId: () => 'c' }));
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace }),
  usePreventRemove: () => () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});
const save = async () => fireEvent.press(screen.getAllByRole('button', { name: 'Enregistrer' }).at(-1)!);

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
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/books/[id]', params: { id: 'nouvel-id', added: 'oui' } }));
  expect(mockCatalog.create).toHaveBeenCalledWith(
    { collectionId: 'c', title: 'Âme rouge', series: null, volume: null, authors: ['Canales', 'Juanjo Guarnido'], publisher: null, year: 2005, isbn: null, summary: null },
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

const found = {
  book: { title: 'Âme rouge', series: 'Blacksad', volume: 3, authors: ['Juan Díaz Canales'], publisher: 'Dargaud', year: 2006, summary: null },
  coverUri: 'file:///couverture.jpg',
};

it('cherche l’ISBN reçu une seule fois, remplit la fiche et l’enregistre avec sa couverture', async () => {
  mockParams = { isbn: '9782205059250' };
  mockLookup.mockResolvedValue(found);
  await render(<NewBookScreen />);
  expect(await screen.findByText('Fiche trouvée. Vérifiez puis enregistrez.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Série (facultatif)').props.value).toBe('Blacksad');
  expect(screen.getByLabelText('Agrandir la couverture')).toBeOnTheScreen();
  await save();
  await waitFor(() => expect(mockCatalog.create).toHaveBeenCalledWith({ ...found.book, collectionId: 'c', isbn: '9782205059250' }, 'file:///couverture.jpg'));
  expect(mockLookup).toHaveBeenCalledTimes(1);
});

it('explique une recherche sans résultat ou en échec, puis remplace la saisie par ce qui est trouvé', async () => {
  await render(<NewBookScreen />);
  const search = () => fireEvent.press(screen.getByRole('button', { name: 'Remplir avec internet' }));
  await search();
  expect(await screen.findByText('ISBN incorrect : vérifiez les chiffres.')).toBeOnTheScreen();
  expect(mockLookup).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('ISBN'), '2-205-05925-4');
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Mon titre');
  await fireEvent.changeText(screen.getByLabelText('Série (facultatif)'), 'Ma série');
  await fireEvent.changeText(screen.getByLabelText('Résumé'), 'Mon résumé');
  mockLookup.mockResolvedValueOnce(null);
  await search();
  expect(await screen.findByText(/Aucune œuvre trouvée/)).toBeOnTheScreen();
  mockLookup.mockRejectedValueOnce(new Error('Recherche impossible'));
  await search();
  expect(await screen.findByText('Recherche impossible')).toBeOnTheScreen();
  mockLookup.mockResolvedValueOnce({ ...found, coverUri: null });
  await search();
  expect(await screen.findByText('Fiche trouvée, sans couverture. Vérifiez puis enregistrez.')).toBeOnTheScreen();
  const value = (label: string) => screen.getByLabelText(label).props.value;
  expect([value('Titre'), value('Série (facultatif)'), value('Tome'), value('Éditeur')]).toEqual(['Âme rouge', 'Blacksad', '3', 'Dargaud']);
  expect(value('Résumé')).toBe('Mon résumé'); // absent d'internet : la saisie reste
});

it('dit dans quelle collection se trouve un ISBN déjà connu, et permet de l’ajouter quand même', async () => {
  const elsewhere = { id: 'x', title: 'Âme rouge', collectionId: 'j', collection: 'Collection de Jean' };
  const here = { ...elsewhere, id: 'y', collectionId: 'c', collection: 'Mes BD' };
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => void buttons?.[1]?.onPress?.());
  mockCatalog.findByIsbn.mockResolvedValueOnce([elsewhere]).mockResolvedValueOnce([elsewhere, here]);
  await render(<NewBookScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await fireEvent.changeText(screen.getByLabelText('ISBN'), '9782205059250');
  for (const [i, name] of ['Collection de Jean', 'Mes BD'].entries()) {
    await save();
    await waitFor(() => expect(mockCatalog.create).toHaveBeenCalledTimes(i + 1));
    expect(alert.mock.lastCall![1]).toContain(`dans la collection « ${name} »`);
  }
  alert.mockRestore();
});
