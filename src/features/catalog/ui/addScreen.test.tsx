import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import AddScreen from '@/app/(tabs)/add';
import { requestAdd } from '@/features/catalog/addRequest';

const mockPush = jest.fn();
const mockCamera = jest.fn();
const mockPermission = jest.fn();
const mockRecognize = jest.fn();
const mockScan = jest.fn();
const mockDelete = jest.fn();
const mockCreate = jest.fn();
const mockFindByIsbn = jest.fn();
const mockLookup = jest.fn();
let mockCollectionId = 'c';
// Objet unique, comme dans l'application : useQuery relit ses données quand ces fonctions changent.
const mockContainer = {
  catalog: { create: mockCreate, findByIsbn: mockFindByIsbn, suggest: async () => ['Juanjo Guarnido'] },
  lookup: { findByIsbn: mockLookup }, images: {},
  collections: { list: async () => [{ id: 'c', name: 'Mes BD', books: 0 }, { id: 'j', name: 'Jean', books: 0 }] },
  changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('@/features/collections/CurrentCollection', () => ({
  useCollectionId: () => mockCollectionId,
  useCurrentCollection: () => ({ current: { id: 'c', name: 'Mes BD', books: 4 }, all: [], choose: jest.fn() }),
}));
/** Retour sur l'onglet, à déclencher à la main. */
let mockFocus = () => undefined as void;
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }), usePreventRemove: () => () => undefined,
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
    jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]);
  },
}));
const comeBackWith = (isbn: string) =>
  act(async () => {
    requestAdd(isbn);
    mockFocus();
  });
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: () => mockPermission(),
  launchCameraAsync: () => mockCamera(),
}));
jest.mock('@/services/ocr/textRecognition', () => ({
  localTextRecognition: { recognize: (uri: string) => mockRecognize(uri), scanBarcodes: (uri: string) => mockScan(uri) },
}));
jest.mock('expo-file-system', () => ({
  File: class {
    exists = true;
    delete: () => void;
    constructor(...path: string[]) {
      this.delete = () => mockDelete(...path);
    }
  },
}));

const PHOTO = 'file:///cache/ImagePicker/isbn.jpg';
beforeEach(() => {
  jest.resetAllMocks();
  mockPermission.mockResolvedValue({ granted: true });
  mockCamera.mockResolvedValue({ canceled: false, assets: [{ uri: PHOTO }] });
  mockScan.mockResolvedValue([]);
  mockCreate.mockResolvedValue('nouvel-id');
  mockFindByIsbn.mockResolvedValue([]);
  mockLookup.mockResolvedValue(null);
  mockCollectionId = 'c';
});
const photograph = async () => {
  await render(<AddScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
};

it('lit l’ISBN, efface la photo puis cherche la fiche', async () => {
  mockRecognize.mockResolvedValue([{ text: 'Dupuis\nISBN 978-2-8001-5155-7' }]);
  await photograph();
  await waitFor(() => expect(mockLookup).toHaveBeenCalledWith('9782800151557'));
  expect(mockRecognize).toHaveBeenCalledWith(PHOTO);
  expect(mockDelete.mock.calls).toEqual([[PHOTO]]);
});

it('préfère le code-barres, et lit le texte si le code-barres est illisible ou n’est pas celui d’un livre', async () => {
  mockScan.mockResolvedValueOnce(['3017620422003', '9782800151557']);
  await photograph();
  await waitFor(() => expect(mockLookup).toHaveBeenCalledTimes(1));
  expect(mockRecognize).not.toHaveBeenCalled();
  mockScan.mockRejectedValueOnce(new Error('panne'));
  mockRecognize.mockResolvedValue([{ text: 'ISBN 2-205-05925-4' }]);
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
  await waitFor(() => expect(mockLookup).toHaveBeenLastCalledWith('2205059254'));
  expect(mockDelete).toHaveBeenCalledTimes(2);
});

it('efface aussi la photo quand rien n’est lu ou que la lecture échoue', async () => {
  mockRecognize.mockResolvedValueOnce([]);
  await photograph();
  expect(await screen.findByText(/Aucun ISBN lu/)).toBeOnTheScreen();
  expect(mockDelete).toHaveBeenCalledTimes(1);
  mockRecognize.mockRejectedValueOnce(new Error('Image illisible'));
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
  expect(await screen.findByText('Image illisible')).toBeOnTheScreen();
  expect(mockDelete).toHaveBeenCalledTimes(2);
  expect(mockLookup).not.toHaveBeenCalled();
});

it('explique un refus d’accès et ne dit rien après une annulation', async () => {
  mockPermission.mockResolvedValueOnce({ granted: false });
  await photograph();
  expect(await screen.findByText(/appareil photo est refusé/)).toBeOnTheScreen();
  mockCamera.mockResolvedValueOnce({ canceled: true, assets: null });
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
  await waitFor(() => expect(screen.queryByText(/appareil photo est refusé/)).toBeNull());
  expect(mockRecognize).not.toHaveBeenCalled();
  expect(mockLookup).not.toHaveBeenCalled();
});

it('accepte toujours un ISBN tapé, X final omis', async () => {
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('ISBN (sans le X final)'), '080442957');
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher par ISBN' }));
  expect(mockLookup).toHaveBeenCalledWith('080442957X');
});

it('propose de corriger un numéro mal lu', async () => {
  mockRecognize.mockResolvedValue([{ text: 'ISBN 2-8001-0080-3' }]);
  await photograph();
  expect(await screen.findByText(/^Numéro mal lu/)).toBeOnTheScreen();
  expect(screen.getByLabelText('ISBN (sans le X final)').props.value).toBe('2800100803');
  expect(mockLookup).not.toHaveBeenCalled();
});

it('cherche par titre ou auteur, sauf si le champ est vide', async () => {
  await render(<AddScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher par titre ou auteur' }));
  expect(screen.getByText('Tapez un titre ou un auteur.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Titre, série, auteur ou tome'), ' blacksad 3 ');
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher par titre ou auteur' }));
  expect(mockPush.mock.calls).toEqual([[{ pathname: '/search', params: { text: 'blacksad 3' } }]]);
});

const line = (text: string, y: number, height: number) => ({ text, box: { x: 0, y, width: 100, height } });

it('photographie la couverture, propose les mots lus et efface la photo', async () => {
  mockRecognize.mockResolvedValue([line('DARGAUD', 900, 95), line('Canales\nGuarnido', 20, 40), line('BLACKSAD', 100, 100), line('Âme rouge', 300, 60)]);
  await render(<AddScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier la couverture' }));
  const field = () => screen.getByLabelText('Titre, série, auteur ou tome').props.value;
  await waitFor(() => expect(field()).toBe('BLACKSAD Âme rouge'));
  expect(mockDelete.mock.calls).toEqual([[PHOTO]]);
  await fireEvent.press(screen.getByText('Âme rouge'));
  await fireEvent.press(screen.getByText('Guarnido'));
  expect(field()).toBe('BLACKSAD Guarnido');
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher par titre ou auteur' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/search', params: { text: 'BLACKSAD Guarnido' } });
});

it('garde la saisie quand la couverture est illisible ou la photo annulée', async () => {
  mockRecognize.mockResolvedValue([line('*', 0, 10)]);
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre, série, auteur ou tome'), 'thorgal');
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier la couverture' }));
  await screen.findByText(/Aucun texte lu/);
  mockCamera.mockResolvedValueOnce({ canceled: true, assets: null });
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier la couverture' }));
  expect(screen.getByLabelText('Titre, série, auteur ou tome').props.value).toBe('thorgal');
  expect(mockDelete).toHaveBeenCalledTimes(1);
});

const save = async () => fireEvent.press(screen.getAllByRole('button', { name: 'Enregistrer' }).at(-1)!);

it('refuse un titre vide et un ISBN faux', async () => {
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('ISBN'), '9782205059251');
  await save();
  expect(await screen.findByText('Le titre est obligatoire.')).toBeOnTheScreen();
  expect(screen.getByText('À corriger :\nLe titre est obligatoire.\nISBN incorrect : vérifiez les chiffres.')).toBeOnTheScreen();
  expect(mockCreate).not.toHaveBeenCalled();
});

it('complète le dernier auteur, enregistre puis ouvre la fiche', async () => {
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await fireEvent.changeText(screen.getByLabelText('Auteur'), 'Canales, guar');
  await fireEvent.press(await screen.findByText('Canales, Juanjo Guarnido'));
  await fireEvent.changeText(screen.getByLabelText('Année de parution'), '2005');
  await save();
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/books/[id]', params: { id: 'nouvel-id', added: 'oui' } }));
  expect(mockCreate).toHaveBeenCalledWith(
    { collectionId: 'c', title: 'Âme rouge', series: null, volume: null, authors: ['Canales', 'Juanjo Guarnido'], publisher: null, year: 2005, isbn: null, summary: null },
    null,
  );
});

it('affiche l’échec et garde la saisie', async () => {
  mockCreate.mockRejectedValueOnce(new Error('disque plein'));
  await render(<AddScreen />);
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
  requestAdd('9782205059250');
  mockLookup.mockResolvedValue(found);
  await render(<AddScreen />);
  expect(await screen.findByText('Fiche trouvée. Vérifiez puis enregistrez.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Série (facultatif)').props.value).toBe('Blacksad');
  expect(screen.getByLabelText('Agrandir la couverture')).toBeOnTheScreen();
  await save();
  await waitFor(() => expect(mockCreate).toHaveBeenCalledWith({ ...found.book, collectionId: 'c', isbn: '9782205059250' }, 'file:///couverture.jpg'));
  expect(mockLookup).toHaveBeenCalledTimes(1);
});

it('ne mélange pas deux œuvres cherchées à la suite, mais garde la saisie à la main', async () => {
  await render(<AddScreen />);
  const value = (label: string) => screen.getByLabelText(label).props.value;
  await fireEvent.changeText(screen.getByLabelText('Résumé'), 'Mon résumé');
  mockLookup.mockResolvedValueOnce(found);
  await comeBackWith('9782205059250');
  expect([value('Titre'), value('Tome'), value('Résumé')]).toEqual(['Âme rouge', '3', 'Mon résumé']);
  mockLookup.mockResolvedValueOnce({ book: { ...found.book, title: 'Seul', series: null, volume: null, publisher: null }, coverUri: null });
  await comeBackWith('9782800151557');
  await screen.findByText('Fiche trouvée, sans couverture. Vérifiez puis enregistrez.');
  expect([value('ISBN'), value('Titre'), value('Série (facultatif)'), value('Tome'), value('Éditeur'), value('Résumé')]).toEqual(
    ['9782800151557', 'Seul', '', '', '', 'Mon résumé']);
  expect(screen.queryByLabelText('Agrandir la couverture')).toBeNull();
  // Sans réponse, rien de l'œuvre précédente ne reste non plus.
  mockLookup.mockRejectedValueOnce(new Error('Recherche impossible'));
  await comeBackWith('9782205059250');
  await screen.findByText('Recherche impossible');
  expect([value('Titre'), value('Résumé')]).toEqual(['', 'Mon résumé']);
});

it('ignore une réponse arrivée après une recherche plus récente', async () => {
  let answer = (_: object) => undefined as void;
  mockLookup.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve))).mockResolvedValueOnce({ ...found, coverUri: null });
  await render(<AddScreen />);
  await comeBackWith('9782800151557');
  await comeBackWith('9782205059250');
  await act(async () => answer({ book: { ...found.book, title: 'Trop tard' }, coverUri: null }));
  expect(screen.getByLabelText('Titre').props.value).toBe('Âme rouge');
});

it('range dans la collection du bandeau au moment d’enregistrer, puis vide la fiche', async () => {
  const { rerender } = await render(<AddScreen />);
  expect(screen.queryByText('Collection')).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  mockCollectionId = 'j';
  await rerender(<AddScreen />);
  await save();
  await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ collectionId: 'j' }), null));
  await waitFor(() => expect(screen.getByLabelText('Titre').props.value).toBe(''));
});

it('dit dans quelle collection se trouve un ISBN déjà connu, et permet de l’ajouter quand même', async () => {
  const elsewhere = { id: 'x', title: 'Âme rouge', collectionId: 'j', collection: 'Collection de Jean' };
  const here = { ...elsewhere, id: 'y', collectionId: 'c', collection: 'Mes BD' };
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => void buttons?.[1]?.onPress?.());
  mockFindByIsbn.mockResolvedValueOnce([elsewhere]).mockResolvedValueOnce([elsewhere, here]);
  await render(<AddScreen />);
  for (const [i, name] of ['Collection de Jean', 'Mes BD'].entries()) {
    await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
    await fireEvent.changeText(screen.getByLabelText('ISBN'), '9782205059250');
    await save();
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(i + 1));
    expect(alert.mock.lastCall![1]).toContain(`dans la collection « ${name} »`);
  }
  alert.mockRestore();
});

it('montre l’ISBN cherché dès le début de la recherche, et le garde si rien n’est trouvé', async () => {
  let answer = (_: null) => undefined as void;
  mockLookup.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
  await render(<AddScreen />);
  await comeBackWith('9782800151557');
  screen.getByText('Recherche de la fiche en cours…');
  expect(screen.getByLabelText('ISBN').props.value).toBe('9782800151557');
  await act(async () => answer(null));
  await screen.findByText(/Aucune œuvre trouvée/);
  expect(screen.getByLabelText('ISBN').props.value).toBe('9782800151557');
});
