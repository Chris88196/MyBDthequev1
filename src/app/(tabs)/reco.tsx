import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/Brand';
import { Field } from '@/components/form';
import { radius, useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Button, ScreenTitle } from '@/components/ui';
import { requestAdd } from '@/features/catalog/addRequest';
import { RemoteCover, thumbnailUrls } from '@/features/catalog/ui/RemoteCover';
import { useOwned } from '@/features/catalog/ui/useOwned';
import { CollectionHeader } from '@/features/collections/CollectionHeader';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import { useReco } from '@/features/reco/useReco';
import type { ProposalCheck, Recommendation } from '@/types/reco';

export default function RecoScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const collectionId = useCollectionId();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: theme.background, paddingTop: insets.top + 8 }]}>
      <Backdrop />
      <CollectionHeader />
      {/* La clé repart d'un écran neuf à chaque changement de collection. */}
      <Reco key={collectionId} collectionId={collectionId} />
    </KeyboardAvoidingView>
  );
}

/** Conseils d'une IA pour la collection ouverte, échangés par le partage et le presse-papiers. */
function Reco({ collectionId }: { collectionId: string }) {
  const { reco, error, setPitch, ask, paste, canRetry, retry } = useReco(collectionId);
  const recommendations = reco?.recommendations;
  const found = useMemo(
    () => (recommendations ?? []).flatMap(({ check }) => (check?.kind === 'found' ? [check.book] : [])),
    [recommendations],
  );
  const owned = useOwned(found);
  if (!reco) return null;
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <ScreenTitle>Reco</ScreenTitle>
      <Field
        label="Qu’aimeriez-vous lire ? (facultatif)"
        placeholder="Par exemple : un polar en BD, ambiance années 50"
        value={reco.pitch}
        onChangeText={setPitch}
        multiline
      />
      <Button label="1. Demander à votre IA" onPress={ask} />
      <Body tone="muted">
        Choisissez l’application de votre IA, puis envoyez. Le message contient votre demande et les titres, auteurs et notes de cette collection.
      </Body>
      <Button label="2. Coller la réponse" selected={false} onPress={paste} />
      <Body tone="muted">Copiez toute la réponse de votre IA, revenez ici, puis touchez ce bouton.</Body>
      {error ? <Body tone="danger">{error}</Body> : null}
      {reco.removed ? (
        <Body tone="muted">
          {reco.removed > 1 ? `${reco.removed} propositions retirées : vous les avez déjà.` : 'Une proposition retirée : vous l’avez déjà.'}
        </Body>
      ) : null}
      {reco.recommendations.map((item) => (
        <Item
          key={`${item.title}|${item.series}`}
          item={item}
          owned={item.check?.kind === 'found' ? owned?.[item.check.book.isbn] : undefined}
        />
      ))}
      {canRetry ? <Button label="Réessayer les catalogues" selected={false} onPress={retry} /> : null}
    </ScrollView>
  );
}

const NOTES: Record<Exclude<ProposalCheck['kind'], 'found'>, string> = {
  other: 'Premier tome non trouvé. Touchez pour voir la série.',
  none: 'Introuvable dans les catalogues : cette œuvre n’existe peut-être pas. Touchez pour chercher.',
  unreachable: 'Un catalogue n’a pas répondu.',
};

function Item({ item, owned }: { item: Recommendation; owned?: string }) {
  const theme = useTheme();
  const router = useRouter();
  const { title, series, authors, reason, check } = item;
  const open = () => {
    if (check?.kind !== 'found') return router.push({ pathname: '/search', params: { text: `${series ?? title} ${authors[0] ?? ''}`.trim() } });
    requestAdd(check.book.isbn);
    router.navigate('/add');
  };
  return (
    <Touchable
      accessibilityRole="button"
      onPress={open}
      style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {/* La clé relance la recherche d'image quand les adresses arrivent. */}
      <RemoteCover key={check?.kind} urls={check?.kind === 'found' ? thumbnailUrls(check.book) : []} width={72} />
      <View style={styles.facts}>
        <Body strong>{title}</Body>
        {series && !title.includes(series) ? <Body>{series}</Body> : null}
        {authors.length ? <Body tone="muted">{authors.join(', ')}</Body> : null}
        <Body>{reason}</Body>
        {check === null ? <Body tone="muted">Vérification en cours…</Body> : null}
        {check && check.kind !== 'found' ? <Body tone={check.kind === 'none' ? 'danger' : 'muted'}>{NOTES[check.kind]}</Body> : null}
        {owned ? <Body tone="highlight">{`Déjà dans « ${owned} »`}</Body> : null}
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, gap: 12 },
  item: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.card, borderWidth: 1 },
  facts: { flex: 1, gap: 4 },
});
