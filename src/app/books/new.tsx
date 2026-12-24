import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { emptyBook } from '@/features/catalog/schemas';
import { BookForm } from '@/features/catalog/ui/BookForm';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import type { KnownBook } from '@/types/catalog';

export default function NewBookScreen() {
  const { catalog } = useContainer();
  const collectionId = useCollectionId();
  const router = useRouter();
  /** Rempli par l'onglet Ajouter : la recherche démarre alors toute seule. */
  const { isbn } = useLocalSearchParams<{ isbn?: string }>();
  const show = (id: string, added?: 'oui') => router.replace({ pathname: '/books/[id]', params: { id, added } });
  return (
    <BookForm
      defaults={{ ...emptyBook, collectionId }}
      searchIsbn={isbn}
      cover={null}
      onSubmit={async (book, cover, leave) => {
        const matches = book.isbn ? await catalog.findByIsbn(book.isbn) : [];
        // Un doublon dans la collection choisie compte plus qu'un exemplaire ailleurs.
        const known = matches.find((match) => match.collectionId === book.collectionId) ?? matches[0];
        if (known) {
          const choice = await askAboutKnownIsbn(known);
          if (choice === 'cancel') return;
          if (choice === 'open') return leave(() => show(known.id));
        }
        const id = await catalog.create(book, cover.kind === 'replace' ? cover.uri : null);
        leave(() => show(id, 'oui'));
      }}
    />
  );
}

function askAboutKnownIsbn({ title, collection }: KnownBook): Promise<'cancel' | 'open' | 'create'> {
  return new Promise((resolve) =>
    Alert.alert(
      'Œuvre déjà enregistrée',
      `« ${title} », dans la collection « ${collection} », porte le même ISBN.`,
      [
        { text: 'Annuler', style: 'cancel', onPress: () => resolve('cancel') },
        { text: 'Ajouter quand même', onPress: () => resolve('create') },
        { text: 'Ouvrir la fiche', onPress: () => resolve('open') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    ),
  );
}
