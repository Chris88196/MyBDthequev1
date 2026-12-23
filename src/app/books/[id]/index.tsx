import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverViewer } from '@/components/CoverViewer';
import { CoverImage } from '@/components/CoverImage';
import { Body, Button, Card, Screen } from '@/components/ui';
import { seriesLabel } from '@/features/catalog/series';
import { useQuery } from '@/hooks/useQuery';
import { errorMessage } from '@/utils/errors';

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  const [enlarged, setEnlarged] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { data: book, error, loading } = useQuery(useCallback(() => catalog.get(id), [catalog, id]));

  if (!book) {
    return (
      <Screen>
        {error ? <Body tone="danger">{error}</Body> : null}
        {!loading && !error && !deleting ? <Body>Ce livre n’existe plus.</Body> : null}
      </Screen>
    );
  }

  const remove = async () => {
    setDeleting(true);
    try {
      await catalog.delete(id);
      router.back();
    } catch (cause) {
      setDeleting(false);
      Alert.alert('Suppression impossible', errorMessage(cause));
    }
  };
  const confirmRemoval = () =>
    Alert.alert('Supprimer ce livre ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: remove },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: book.title }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel="Agrandir la couverture"
          disabled={!book.cover}
          onPress={() => setEnlarged(true)}>
          <CoverImage cover={book.cover} title={book.title} size="full" style={styles.cover} />
        </Pressable>
        <View style={styles.facts}>
          <Body strong>{book.title}</Body>
          {book.series ? <Body>{seriesLabel(book)}</Body> : null}
          {book.authors.length ? <Body>{book.authors.join(', ')}</Body> : null}
          {book.publisher || book.year ? <Body>{[book.publisher, book.year].filter(Boolean).join(', ')}</Body> : null}
          {book.isbn ? <Body tone="muted">ISBN {book.isbn}</Body> : null}
        </View>
      </View>
      {enlarged && book.cover ? <CoverViewer cover={book.cover} onClose={() => setEnlarged(false)} /> : null}
      {book.summary ? (
        <Card title="Résumé">
          <Body>{book.summary}</Body>
        </Card>
      ) : null}
      <Button label="Modifier" onPress={() => router.push({ pathname: '/books/[id]/edit', params: { id } })} />
      <Button label="Supprimer" tone="danger" selected={false} disabled={deleting} onPress={confirmRemoval} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 16 },
  cover: { width: 130 },
  facts: { flex: 1, gap: 4 },
});
