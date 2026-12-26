import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverImage } from '@/components/CoverImage';
import { IconButton } from '@/components/IconButton';
import { Touchable } from '@/components/Touchable';
import { Body, Button, Screen } from '@/components/ui';
import { seriesLabel } from '@/features/catalog/series';
import { RatingStars } from '@/features/catalog/ui/RatingStars';
import { Summary } from '@/features/catalog/ui/Summary';
import { syncLabel } from '@/features/updates/labels';
import { useQuery } from '@/hooks/useQuery';
import { errorMessage } from '@/utils/errors';

export default function BookScreen() {
  /** `added` : le livre vient d'être enregistré, on propose d'en ajouter un autre. */
  const { id, added } = useLocalSearchParams<{ id: string; added?: string }>();
  const { catalog, images } = useContainer();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const { data: book, error, loading } = useQuery(useCallback(() => catalog.get(id), [catalog, id]));

  if (!book) {
    return (
      <Screen>
        {error ? <Body tone="danger">{error}</Body> : null}
        {!loading && !error && !deleting ? <Body>Cette œuvre n’existe plus.</Body> : null}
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
  const rate = async (rating: number | null) => {
    try {
      await catalog.setRating(id, rating);
    } catch (cause) {
      Alert.alert('Note non enregistrée', errorMessage(cause));
    }
  };
  const confirmRemoval = () =>
    Alert.alert('Supprimer cette œuvre ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: remove },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: book.title }} />
      {/* L'œuvre qui vient d'être enregistrée arrive en douceur. */}
      <Animated.View entering={added ? FadeInDown.duration(250) : undefined} style={styles.header}>
        <Touchable
          accessibilityRole="imagebutton"
          accessibilityLabel="Agrandir la couverture"
          disabled={!book.cover}
          dimmed={false}
          onPress={() => book.cover && router.push({ pathname: '/cover', params: { uri: images.uri(book.cover) } })}>
          <CoverImage cover={book.cover} title={book.title} size="full" style={styles.cover} />
        </Touchable>
        <View style={styles.facts}>
          <Body strong>{book.title}</Body>
          {book.series ? <Body>{seriesLabel(book)}</Body> : null}
          {book.authors.length ? <Body>{book.authors.join(', ')}</Body> : null}
          {book.publisher || book.year ? <Body>{[book.publisher, book.year].filter(Boolean).join(', ')}</Body> : null}
          {book.isbn ? <Body tone="muted">ISBN {book.isbn}</Body> : null}
          <Body tone="muted">Collection : {book.collection}</Body>
          <Body tone={book.syncFailed ? 'danger' : 'muted'}>{syncLabel(book)}</Body>
        </View>
      </Animated.View>
      <RatingStars rating={book.rating} onRate={rate} />
      {book.summary ? <Summary text={book.summary} /> : null}
      <View style={styles.buttons}>
        <View style={styles.main}>
          <Button label="Modifier" selected={!added} onPress={() => router.push({ pathname: '/books/[id]/edit', params: { id } })} />
        </View>
        <IconButton danger size={50} icon={{ ios: 'trash', android: 'delete' }} label="Supprimer" disabled={deleting} onPress={confirmRemoval} />
      </View>
      {added ? <Button label="Ajouter une autre œuvre" onPress={() => router.dismissTo('/add')} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 16 },
  cover: { width: 130 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  main: { flex: 1 },
  facts: { flex: 1, gap: 4 },
});
