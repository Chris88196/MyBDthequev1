import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Chip } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { useUpdates } from '@/features/updates/useUpdates';
import { useQuery } from '@/hooks/useQuery';
import { errorMessage } from '@/utils/errors';

/** Choix des collections avant la mise à jour des œuvres ; toutes au départ. */
export default function BooksUpdateScreen() {
  const { catalog, collections } = useContainer();
  const { start } = useUpdates();
  const router = useRouter();
  const { data: all, error } = useQuery(collections.list);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chosen = (all ?? []).filter(({ id }) => !excluded.includes(id)).map(({ id }) => id);

  const launch = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const ids = await catalog.listIncomplete(chosen);
      if (!ids.length) return setNotice('Toutes ces œuvres sont complètes.');
      start([{ kind: 'books', ids }]);
      router.replace('/updates');
    } catch (cause) {
      setNotice(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Card title="Collections à mettre à jour">
        <View style={styles.chips}>
          {all?.map(({ id, name, books }) => (
            <Chip
              key={id}
              label={`${name} (${books})`}
              selected={!excluded.includes(id)}
              onPress={() => setExcluded(excluded.includes(id) ? excluded.filter((other) => other !== id) : [...excluded, id])}
            />
          ))}
        </View>
        <Body tone="muted">
          Complète d’après l’ISBN les champs vides et la couverture. Ce qui est déjà rempli n’est jamais remplacé.
        </Body>
        <Button label="Lancer la mise à jour" busy={busy} disabled={!chosen.length} onPress={launch} />
        {notice ?? error ? <Body>{notice ?? error}</Body> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
