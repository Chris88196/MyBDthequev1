import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import AddScreen from '@/app/(tabs)/add';

const mockPush = jest.fn();
const mockCamera = jest.fn();
const mockPermission = jest.fn();
const mockRecognize = jest.fn();
const mockScan = jest.fn();
const mockDelete = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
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
});
const photograph = async () => {
  await render(<AddScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
};

it('lit l’ISBN, efface la photo puis ouvre la recherche', async () => {
  mockRecognize.mockResolvedValue([{ text: 'Dupuis\nISBN 978-2-8001-5155-7' }]);
  await photograph();
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/books/new', params: { isbn: '9782800151557' } }));
  expect(mockRecognize).toHaveBeenCalledWith(PHOTO);
  expect(mockDelete.mock.calls).toEqual([[PHOTO]]);
});

it('préfère le code-barres, et lit le texte si le code-barres est illisible ou n’est pas celui d’un livre', async () => {
  mockScan.mockResolvedValueOnce(['3017620422003', '9782800151557']);
  await photograph();
  await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
  expect(mockRecognize).not.toHaveBeenCalled();
  mockScan.mockRejectedValueOnce(new Error('panne'));
  mockRecognize.mockResolvedValue([{ text: 'ISBN 2-205-05925-4' }]);
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
  await waitFor(() => expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/books/new', params: { isbn: '2205059254' } }));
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
  expect(mockPush).not.toHaveBeenCalled();
});

it('explique un refus d’accès et ne dit rien après une annulation', async () => {
  mockPermission.mockResolvedValueOnce({ granted: false });
  await photograph();
  expect(await screen.findByText(/appareil photo est refusé/)).toBeOnTheScreen();
  mockCamera.mockResolvedValueOnce({ canceled: true, assets: null });
  await fireEvent.press(screen.getByRole('button', { name: 'Photographier l’ISBN' }));
  await waitFor(() => expect(screen.queryByText(/appareil photo est refusé/)).toBeNull());
  expect(mockRecognize).not.toHaveBeenCalled();
  expect(mockPush).not.toHaveBeenCalled();
});

it('accepte toujours un ISBN tapé, X final omis', async () => {
  await render(<AddScreen />);
  await fireEvent.changeText(screen.getByLabelText('Ou tapez l’ISBN (sans le X final)'), '080442957');
  await fireEvent.press(screen.getByRole('button', { name: 'Rechercher' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/books/new', params: { isbn: '080442957X' } });
});

it('propose de corriger un numéro mal lu', async () => {
  mockRecognize.mockResolvedValue([{ text: 'ISBN 2-8001-0080-3' }]);
  await photograph();
  expect(await screen.findByText(/^Numéro mal lu/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Ou tapez l’ISBN (sans le X final)').props.value).toBe('2800100803');
  expect(mockPush).not.toHaveBeenCalled();
});

it('cherche par titre ou auteur, sauf si le champ est vide', async () => {
  await render(<AddScreen />);
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher sur internet' }));
  expect(screen.getByText('Tapez un titre ou un auteur.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Titre, série, auteur ou tome'), ' blacksad 3 ');
  await fireEvent.press(screen.getByRole('button', { name: 'Chercher sur internet' }));
  expect(mockPush.mock.calls).toEqual([[{ pathname: '/search', params: { text: 'blacksad 3' } }]]);
});
