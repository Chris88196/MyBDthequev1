import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Chip } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { useUpdates } from '@/features/updates/useUpdates';
import { useQuery } from '@/hooks/useQuery';

/** Choix des collections avant la mise à jour des œuvres ; toutes au départ. */
export default function BooksUpdateScreen() {
  const { catalog, collections, syncedSince } = useContainer();
  const { start } = useUpdates();
  const router = useRouter();
  const { data, error } = useQuery(
    useCallback(
      async () => ({ all: await collections.list(), incomplete: await catalog.listIncomplete(await syncedSince()) }),
      [catalog, collections, syncedSince],
    ),
  );
  const [excluded, setExcluded] = useState<string[]>([]);
  const ids = (data?.incomplete ?? []).filter(({ collectionId }) => !excluded.includes(collectionId)).map(({ id }) => id);
  const countIn = (collection: string) => data!.incomplete.filter(({ collectionId }) => collectionId === collection).length;

  const launch = () => {
    start([{ kind: 'books', ids }]);
    router.replace('/updates');
  };

  return (
    <Screen>
      <Card title="Collections à mettre à jour">
        <View style={styles.chips}>
          {data?.all.map(({ id, name }) => (
            <Chip
              key={id}
              label={`${name} (${countIn(id)})`}
              selected={!excluded.includes(id)}
              onPress={() => setExcluded(excluded.includes(id) ? excluded.filter((other) => other !== id) : [...excluded, id])}
            />
          ))}
        </View>
        <Body tone="muted">
          Entre parenthèses, les œuvres à synchroniser : ni complètes, ni sans ISBN, ni synchronisées récemment. Ce qui est déjà rempli n’est jamais
          remplacé.
        </Body>
        <Button
          label={ids.length ? `Mettre à jour ${ids.length} œuvre${ids.length > 1 ? 's' : ''}` : 'Rien à mettre à jour'}
          disabled={!ids.length}
          onPress={launch}
        />
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
