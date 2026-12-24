import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContainer } from '@/bootstrap/AppProvider';
import { Backdrop } from '@/components/Brand';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button } from '@/components/ui';
import { DEFAULT_SEARCH } from '@/database/repositories/settingsRepository';
import { seriesLabel } from '@/features/catalog/series';
import { RemoteCover } from '@/features/catalog/ui/RemoteCover';
import { useQuery } from '@/hooks/useQuery';
import { amazonCovers } from '@/services/lookup/amazonCover';
import type { SearchResult } from '@/services/lookup/textSearch';
import { errorMessage } from '@/utils/errors';

interface State {
  results: SearchResult[];
  searching: boolean;
  incomplete: boolean;
  error: string | null;
}
const START: State = { results: [], searching: true, incomplete: false, error: null };

/** Propositions d'internet pour un titre ou un auteur. Choisir une œuvre ouvre sa fiche, remplie par son ISBN. */
export default function SearchScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { text = '' } = useLocalSearchParams<{ text?: string }>();
  const { textSearch, settings } = useContainer();
  const [state, setState] = useState(START);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const run = async () => {
      const [limit, editions, language] = await Promise.all([
        settings.get('searchLimit'), settings.get('searchEditions'), settings.get('searchLanguage'),
      ]);
      const options = {
        limit: limit ?? DEFAULT_SEARCH.searchLimit,
        editions: editions ?? DEFAULT_SEARCH.searchEditions,
        frenchOnly: (language ?? DEFAULT_SEARCH.searchLanguage) === 'french',
      };
      return textSearch(text, options, (results) => active && setState({ ...START, results }));
    };
    run().then(
      ({ results, incomplete }) => active && setState({ results, incomplete, searching: false, error: null }),
      (cause) => active && setState({ ...START, searching: false, error: errorMessage(cause) }),
    );
    return () => {
      active = false;
    };
  }, [text, attempt, textSearch, settings]);

  const { results, searching, incomplete, error } = state;
  const owned = useOwned(results);
  const retry = () => {
    setState(START);
    setAttempt((count) => count + 1);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <Backdrop />
      <FlatList
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        data={results}
        keyExtractor={({ isbn }) => isbn}
        ListHeaderComponent={
          <View style={styles.header}>
            <Body strong>{`« ${text} »`}</Body>
            {searching ? (
              <View style={styles.progress}>
                <ActivityIndicator color={theme.accent} />
                <Body tone="muted">{results.length ? 'Premiers résultats, recherche en cours…' : 'Recherche en cours…'}</Body>
              </View>
            ) : null}
            {error ? <Body tone="danger">{error}</Body> : null}
            {!searching && !error && !results.length ? (
              <Body>Aucune œuvre trouvée avec un ISBN. Essayez avec moins de mots, ou saisissez la fiche à la main.</Body>
            ) : null}
            {incomplete ? <Body tone="muted">Un catalogue n’a pas répondu : la liste est peut-être incomplète.</Body> : null}
            {error || incomplete ? <Button label="Réessayer" selected={false} onPress={retry} /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <Touchable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/books/new', params: { isbn: item.isbn } })}
            style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <RemoteCover urls={[...item.coverUrls.map((url) => url.replace('-L.jpg', '-M.jpg')), ...amazonCovers(item.isbn)]} width={60} />
            <View style={styles.facts}>
              <Body strong>{item.title}</Body>
              {item.series ? <Body>{seriesLabel(item)}</Body> : null}
              {item.authors.length ? <Body>{item.authors.join(', ')}</Body> : null}
              {item.publisher || item.year ? <Body tone="muted">{[item.publisher, item.year].filter(Boolean).join(', ')}</Body> : null}
              {owned?.[item.isbn] ? <Body tone="highlight">{`Déjà dans « ${owned[item.isbn]} »`}</Body> : null}
            </View>
          </Touchable>
        )}
      />
    </View>
  );
}

/** Collections où se trouve déjà chaque proposition, par ISBN ; relues après chaque ajout. */
function useOwned(results: SearchResult[]) {
  const { catalog } = useContainer();
  const load = useCallback(async () => {
    const entries = await Promise.all(results.map(async ({ isbn, isbns }) => {
      const known = (await Promise.all(isbns.map(catalog.findByIsbn))).flat();
      return [isbn, [...new Set(known.map(({ collection }) => collection))].join(' », « ')] as const;
    }));
    return Object.fromEntries(entries) as Record<string, string>;
  }, [catalog, results]);
  return useQuery(load).data;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  header: { gap: 12 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  item: { flexDirection: 'row', gap: 12, padding: 10, borderRadius: radius.card, borderWidth: 1 },
  facts: { flex: 1, gap: 2 },
});
