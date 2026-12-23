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
            await catalog.update(id, values, cover);
            leave(() => router.back());
          }}
        />
      )}
    </LoadOnce>
  );
}
