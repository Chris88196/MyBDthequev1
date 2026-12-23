import { fireEvent, render, screen } from '@testing-library/react-native';

import BookScreen from '@/app/books/[id]/index';

const mockBook = { id: 'a', title: 'Âme rouge', series: null, volume: null, authors: [], publisher: null, year: null, isbn: null, summary: null };
let mockCover: object | null;
const mockContainer = {
  catalog: { get: async () => ({ ...mockBook, cover: mockCover }) },
  images: { uri: () => 'file:///couverture.jpg' },
  changes: { subscribe: () => () => undefined },
};
jest.mock('@/bootstrap/AppProvider', () => ({ useContainer: () => mockContainer }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useLocalSearchParams: () => ({ id: 'a' }), useRouter: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

it('agrandit la couverture puis la referme d’un appui', async () => {
  mockCover = { id: 'i', relativePath: 'covers/i.jpg' };
  await render(<BookScreen />);
  await fireEvent.press(await screen.findByLabelText('Agrandir la couverture'));
  await fireEvent.press(screen.getByLabelText('Fermer la couverture'));
  expect(screen.queryByLabelText('Fermer la couverture')).toBeNull();
});

it('n’agrandit rien sans couverture', async () => {
  mockCover = null;
  await render(<BookScreen />);
  await fireEvent.press(await screen.findByLabelText('Agrandir la couverture'));
  expect(screen.queryByLabelText('Fermer la couverture')).toBeNull();
});
