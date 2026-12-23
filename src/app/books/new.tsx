import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { emptyBook } from '@/features/catalog/schemas';
import { BookForm } from '@/features/catalog/ui/BookForm';

export default function NewBookScreen() {
  const { catalog } = useContainer();
  const router = useRouter();
  /** Rempli par l'onglet Ajouter : la recherche démarre alors toute seule. */
  const { isbn } = useLocalSearchParams<{ isbn?: string }>();
  const show = (id: string, added?: 'oui') => router.replace({ pathname: '/books/[id]', params: { id, added } });
  return (
    <BookForm
      defaults={emptyBook}
      searchIsbn={isbn}
      cover={null}
      onSubmit={async (book, cover, leave) => {
        const known = book.isbn ? (await catalog.findByIsbn(book.isbn))[0] : undefined;
        if (known) {
          const choice = await askAboutKnownIsbn(known.title);
          if (choice === 'cancel') return;
          if (choice === 'open') return leave(() => show(known.id));
        }
        const id = await catalog.create(book, cover.kind === 'replace' ? cover.uri : null);
        leave(() => show(id, 'oui'));
      }}
    />
  );
}

function askAboutKnownIsbn(title: string): Promise<'cancel' | 'open' | 'create'> {
  return new Promise((resolve) =>
    Alert.alert(
      'Livre déjà enregistré',
      `« ${title} » porte le même ISBN.`,
      [
        { text: 'Annuler', style: 'cancel', onPress: () => resolve('cancel') },
        { text: 'Ajouter quand même', onPress: () => resolve('create') },
        { text: 'Ouvrir la fiche', onPress: () => resolve('open') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    ),
  );
}
