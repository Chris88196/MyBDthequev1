import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverImage } from '@/components/CoverImage';
import { Body, Button, Screen } from '@/components/ui';
import { missingVolumes } from '@/features/catalog/series';
import { BookListItem } from '@/features/catalog/ui/BookListItem';
import { SeriesProgress } from '@/features/catalog/ui/SeriesProgress';
import { SeriesTotalEditor } from '@/features/catalog/ui/SeriesTotalEditor';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import { useQuery } from '@/hooks/useQuery';
import { pickImage, takePhoto } from '@/services/images/camera';
import { wikipediaSearchPage } from '@/services/lookup/wikipedia';
import { errorMessage } from '@/utils/errors';

export default function SeriesBooksScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const collectionId = useCollectionId();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const { data, error } = useQuery(
    useCallback(
      async () => ({ series: await catalog.getSeries(id, collectionId), books: await catalog.seriesBooks(id, collectionId) }),
      [catalog, id, collectionId],
    ),
  );
  const series = data?.series;
  const missing = series ? missingVolumes(series.volumes, series.total) : '';

  const replacePicture = async (pick: () => Promise<string | null>) => {
    setSaving(true);
    try {
      const uri = await pick();
      if (uri) await catalog.replaceSeriesPicture(id, uri);
    } catch (cause) {
      Alert.alert('Vignette non modifiée', errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };
  const choosePicture = () =>
    Alert.alert('Changer la vignette', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Prendre une photo', onPress: () => replacePicture(takePhoto) },
      { text: 'Choisir une image', onPress: () => replacePicture(pickImage) },
    ], { cancelable: true });

  const openPage = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert('Page non ouverte', 'Aucun navigateur n’a pu ouvrir Wikipédia.'));

  return (
    <Screen>
      <Stack.Screen options={{ title: series?.name ?? '' }} />
      {error ? <Body tone="danger">{error}</Body> : null}
      {data && !series ? <Body>Cette collection n’a plus d’œuvre de cette série.</Body> : null}
      {series ? (
        <View style={styles.header}>
          <CoverImage cover={series.cover} title={series.name} style={styles.picture} />
          <View style={styles.facts}>
            <SeriesProgress series={series} />
            {missing ? <Body>Manque : {missing}</Body> : null}
            <Button label="Changer la vignette" selected={false} busy={saving} onPress={choosePicture} />
          </View>
        </View>
      ) : null}
      {series ? <SeriesTotalEditor series={series} onSave={(total) => catalog.setManualTotal(id, total)} /> : null}
      {series ? (
        <Button
          label={series.wikipediaUrl ? 'Voir la page Wikipédia' : 'Chercher sur Wikipédia'}
          selected={false}
          onPress={() => openPage(series.wikipediaUrl ?? wikipediaSearchPage(series.name))}
        />
      ) : null}
      {data?.books.map((book) => (
        <BookListItem key={book.id} item={book} onPress={() => router.push({ pathname: '/books/[id]', params: { id: book.id } })} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 16 },
  picture: { width: 110 },
  facts: { flex: 1, gap: 8 },
});
