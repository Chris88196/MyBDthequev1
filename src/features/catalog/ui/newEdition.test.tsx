import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import NewEditionScreen from '@/app/editions/new';

const mockCatalog = {
  create: jest.fn(async (_input: unknown) => 'nouvel-id'),
  findByIsbn: jest.fn(async () => []),
  suggest: jest.fn(async () => ['Juanjo Guarnido']),
};
const mockReplace = jest.fn();
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => ({ catalog: mockCatalog, images: {} }) }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ replace: mockReplace }),
  usePreventRemove: () => () => undefined,
}));

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

beforeEach(() => jest.clearAllMocks());
const save = async () => fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));

it('refuse un titre vide et un ISBN faux', async () => {
  await render(<NewEditionScreen />);
  await fireEvent.changeText(screen.getByLabelText('ISBN'), '9782205059251');
  await save();
  expect(await screen.findByText('Le titre est obligatoire.')).toBeOnTheScreen();
  expect(screen.getByText('ISBN incorrect : vérifiez les chiffres.')).toBeOnTheScreen();
  expect(screen.getByText('À corriger :\nLe titre est obligatoire.\nISBN incorrect : vérifiez les chiffres.')).toBeOnTheScreen();
  expect(mockCatalog.create).not.toHaveBeenCalled();
});

it('enregistre la saisie convertie puis ouvre la fiche', async () => {
  await render(<NewEditionScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await fireEvent.changeText(screen.getByLabelText('Auteur 2'), 'guar');
  await fireEvent.press(await screen.findByText('Juanjo Guarnido'));
  await fireEvent.changeText(screen.getByLabelText('Prix d’achat (€)'), '14,50');
  await save();
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/editions/[id]', params: { id: 'nouvel-id' } }));
  expect(mockCatalog.create).toHaveBeenCalledWith(
    expect.objectContaining({
      work: { input: expect.objectContaining({ title: 'Âme rouge', authors: [{ name: 'Juanjo Guarnido', role: 'ARTIST' }] }) },
      copy: expect.objectContaining({ purchasePriceCents: 1450 }),
    }),
  );
});

it('affiche l’échec et garde la saisie', async () => {
  mockCatalog.create.mockRejectedValueOnce(new Error('disque plein'));
  await render(<NewEditionScreen />);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  await save();
  expect(await screen.findByText('Enregistrement impossible : disque plein')).toBeOnTheScreen();
  expect(screen.getByLabelText('Titre').props.value).toBe('Âme rouge');
});
