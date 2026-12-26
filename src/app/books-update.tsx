import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Chip } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { useUpdates } from '@/features/updates/useUpdates';
import { useQuery } from '@/hooks/useQuery';

/** Choix des collections avant la mise à jour des œuvres. Aucune au départ, sauf s'il n'y en a qu'une : toucher une collection la choisit. */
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
  const [touched, setTouched] = useState<string[] | null>(null);
  const chosen = touched ?? (data?.all.length === 1 ? [data.all[0]!.id] : []);
  const ids = (data?.incomplete ?? []).filter(({ collectionId }) => chosen.includes(collectionId)).map(({ id }) => id);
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
              label={`${chosen.includes(id) ? '✓ ' : ''}${name} (${countIn(id)})`}
              accessibilityLabel={`${name} (${countIn(id)})`}
              selected={chosen.includes(id)}
              onPress={() => setTouched(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])}
            />
          ))}
        </View>
        <Body tone="muted">
          Entre parenthèses, les œuvres à synchroniser : ni complètes, ni sans ISBN, ni synchronisées récemment. Ce qui est déjà rempli n’est jamais
          remplacé.
        </Body>
        <Button
          label={
            ids.length ? `Mettre à jour ${ids.length} œuvre${ids.length > 1 ? 's' : ''}` : chosen.length ? 'Rien à mettre à jour' : 'Choisissez une collection'
          }
          disabled={!ids.length}
          onPress={launch}
        />
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
