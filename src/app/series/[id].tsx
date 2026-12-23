import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { Body, Screen } from '@/components/ui';
import { missingVolumes } from '@/features/catalog/series';
import { BookListItem } from '@/features/catalog/ui/BookListItem';
import { useQuery } from '@/hooks/useQuery';

export default function SeriesBooksScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  const { data: books, error } = useQuery(useCallback(() => catalog.seriesBooks(id), [catalog, id]));
  const missing = missingVolumes((books ?? []).flatMap((book) => (book.volume === null ? [] : [book.volume])));
  return (
    <Screen>
      <Stack.Screen options={{ title: books?.[0]?.series ?? '' }} />
      {error ? <Body tone="danger">{error}</Body> : null}
      {books?.length === 0 ? <Body>Cette série n’a plus de livre.</Body> : null}
      {missing ? <Body>Manque : {missing}</Body> : null}
      {books?.map((book) => (
        <BookListItem key={book.id} item={book} onPress={() => router.push({ pathname: '/books/[id]', params: { id: book.id } })} />
      ))}
    </Screen>
  );
}
