import { useLocalSearchParams, useRouter } from 'expo-router';

import { useContainer } from '@/bootstrap/AppProvider';
import { LoadOnce } from '@/components/LoadOnce';
import { bookToForm } from '@/features/catalog/schemas';
import { BookForm } from '@/features/catalog/ui/BookForm';

export default function EditBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  return (
    <LoadOnce load={() => catalog.get(id)}>
      {(book) => (
        <BookForm
          defaults={bookToForm(book)}
          cover={book.cover}
          onSubmit={async (values, cover, leave) => {
            // Une mise à jour en cours a pu compléter la fiche pendant la saisie.
            await catalog.update(id, values, cover, book);
            leave(() => router.back());
          }}
        />
      )}
    </LoadOnce>
  );
}
