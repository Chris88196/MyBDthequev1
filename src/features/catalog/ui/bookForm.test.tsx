import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { emptyBook } from '../schemas';
import { BookForm } from './BookForm';

const mockLookup = jest.fn();
jest.mock('@/bootstrap/AppProvider', () => ({
  useContainer: () => ({ catalog: { suggest: async () => [] }, lookup: { findByIsbn: mockLookup }, images: { uri: () => 'file:///ancienne.jpg' } }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({}), usePreventRemove: () => () => undefined }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const saved = { ...emptyBook, title: 'Ancien', series: 'Ancienne série', volume: '9', isbn: '9782205059250' };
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
  await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({ ...book, isbn: '9782205059250' }, cover, expect.any(Function)),
  );
});
