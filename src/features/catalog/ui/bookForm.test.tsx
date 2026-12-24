import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { emptyBook } from '../schemas';
import { BookForm } from './BookForm';

const mockLookup = jest.fn();
const mockCollections = jest.fn(async () => [{ id: 'c', name: 'Mes BD', books: 1 }]);
// Objet unique, comme dans l'application : useQuery relit ses données quand ces fonctions changent.
const mockContainer = {
  catalog: { suggest: async () => [] }, lookup: { findByIsbn: mockLookup }, collections: { list: mockCollections },
  changes: { subscribe: () => () => undefined }, images: { uri: () => 'file:///ancienne.jpg' },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('expo-router', () => ({ useRouter: () => ({}), usePreventRemove: () => () => undefined }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const saved = { ...emptyBook, collectionId: 'c', title: 'Ancien', series: 'Ancienne série', volume: '9', isbn: '9782205059250' };
const book = { title: 'Âme rouge', series: 'Blacksad', volume: null, authors: [], publisher: null, year: null, summary: null };

it.each([
  ['remplace la couverture enregistrée', 'file:///nouvelle.jpg', { kind: 'replace', uri: 'file:///nouvelle.jpg' }],
  ['garde la couverture si internet n’en a pas', null, { kind: 'keep' }],
])('%s', async (_case, coverUri, cover) => {
  mockLookup.mockResolvedValue({ book, coverUri });
  const onSubmit = jest.fn(async () => undefined);
  await render(<BookForm defaults={saved} cover={{ id: 'i', relativePath: 'covers/i.jpg' }} onSubmit={onSubmit} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Remplir avec internet' }));
  await screen.findByText(/^Fiche trouvée/);
  await fireEvent.press(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({ ...book, collectionId: 'c', isbn: '9782205059250' }, cover, expect.any(Function)),
  );
});

it('change une œuvre de collection, choix affiché seulement s’il y en a plusieurs', async () => {
  const onSubmit = jest.fn(async () => undefined);
  const { unmount } = await render(<BookForm defaults={saved} cover={null} onSubmit={onSubmit} />);
  await waitFor(() => expect(mockCollections).toHaveBeenCalled());
  expect(screen.queryByText('Collection')).toBeNull();
  await unmount();
  mockCollections.mockResolvedValueOnce([{ id: 'c', name: 'Mes BD', books: 1 }, { id: 'j', name: 'Collection de Jean', books: 0 }]);
  await render(<BookForm defaults={saved} cover={null} onSubmit={onSubmit} />);
  await fireEvent.press(await screen.findByText('Collection de Jean'));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Enregistrer' })[0]!);
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ collectionId: 'j' }), { kind: 'keep' }, expect.any(Function)));
});

it('répète « Enregistrer » en haut dès que le titre est rempli', async () => {
  await render(<BookForm defaults={{ ...emptyBook, collectionId: 'c' }} cover={null} onSubmit={jest.fn()} />);
  expect(screen.getAllByRole('button', { name: 'Enregistrer' })).toHaveLength(1);
  await fireEvent.changeText(screen.getByLabelText('Titre'), 'Âme rouge');
  expect(screen.getAllByRole('button', { name: 'Enregistrer' })).toHaveLength(2);
});
