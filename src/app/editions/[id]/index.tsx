import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { CoverImage } from '@/components/CoverImage';
import { Body, Button, Card, Screen } from '@/components/ui';
import { conditionLabels, editionTypeLabels, roleLabels, workTypeLabels } from '@/features/catalog/labels';
import { formatPrice } from '@/features/catalog/schemas';
import { useQuery } from '@/hooks/useQuery';
import type { DeletionImpact } from '@/types/catalog';
import { formatFrenchDate } from '@/utils/dates';
import { errorMessage } from '@/utils/errors';

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

export default function EditionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const { data, error, loading } = useQuery(useCallback(() => catalog.getEdition(id), [catalog, id]));

  if (!data) {
    return (
      <Screen>
        {error ? <Body tone="danger">{error}</Body> : null}
        {!loading && !error && !deleting ? <Body>Cette fiche n’existe plus.</Body> : null}
      </Screen>
    );
  }
  const { work, edition, copies, otherEditions } = data;

  const remove = async () => {
    try {
      const impact = await catalog.deletionImpact(id);
      const blocked = describeBlockers(impact);
      if (blocked) {
        Alert.alert('Suppression impossible', blocked);
        return;
      }
      const lost = [
        impact.copies ? plural(impact.copies, 'exemplaire') : null,
        impact.deletesWork ? "l'œuvre, dont c'est la dernière édition" : null,
      ].filter(Boolean);
      Alert.alert(
        'Supprimer cette édition ?',
        `${lost.length ? `Seront aussi supprimés : ${lost.join(' et ')}. ` : ''}Cette action est définitive.`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: async () => {
              setDeleting(true);
              try {
                await catalog.deleteEdition(id);
                router.back();
              } catch (cause) {
                setDeleting(false);
                Alert.alert('Suppression impossible', errorMessage(cause));
              }
            },
          },
        ],
      );
    } catch (cause) {
      Alert.alert('Suppression impossible', errorMessage(cause));
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: edition.title }} />
      <View style={styles.header}>
        <CoverImage cover={data.cover} title={edition.title} size="full" style={styles.cover} />
        <View style={styles.summary}>
          <Body strong>{edition.title}</Body>
          {edition.title !== work.title ? <Body tone="muted">Œuvre : {work.title}</Body> : null}
          {work.authors.map((author) => (
            <Body key={`${author.name}-${author.role}`}>
              {author.name} ({roleLabels[author.role].toLowerCase()})
            </Body>
          ))}
        </View>
      </View>

      <Card title={`Mes exemplaires (${copies.length})`}>
        {copies.length === 0 ? <Body tone="muted">Vous ne possédez pas cette édition.</Body> : null}
        {copies.map((copy, index) => {
          const facts = [
            copy.condition && conditionLabels[copy.condition],
            copy.location,
            copy.acquisitionDate && `acquis le ${formatFrenchDate(copy.acquisitionDate)}`,
            copy.purchasePriceCents !== null && `${formatPrice(copy.purchasePriceCents)} €`,
          ].filter(Boolean);
          return (
            <View key={copy.id} style={styles.copy}>
              <Body>
                {index + 1}. {facts.join(', ') || 'Sans précision'}
              </Body>
              {copy.comment ? <Body tone="muted">{copy.comment}</Body> : null}
              <Button
                label={`Modifier l’exemplaire ${index + 1}`}
                selected={false}
                onPress={() => router.push({ pathname: '/copies/[id]', params: { id: copy.id } })}
              />
            </View>
          );
        })}
        <Button
          label="Ajouter un exemplaire"
          onPress={() => router.push({ pathname: '/copies/new', params: { editionId: id } })}
        />
      </Card>

      <Card title="Édition">
        <Fact label="Éditeur" value={edition.publisher} />
        <Fact label="Parution" value={formatFrenchDate(edition.publicationDate)} />
        <Fact label="Type d’édition" value={editionTypeLabels[edition.editionType]} />
        <Fact label="ISBN" value={edition.isbn} />
        <Fact label="Pages" value={edition.pageCount?.toString()} />
        <Fact label="Format" value={edition.format} />
        <Fact label="Langue" value={edition.language} />
        <Button
          label="Modifier l’édition"
          selected={false}
          onPress={() => router.push({ pathname: '/editions/[id]/edit', params: { id } })}
        />
      </Card>

      <Card title="Œuvre">
        <Fact label="Type" value={workTypeLabels[work.workType]} />
        <Fact label="Genre" value={work.genre} />
        <Fact label="Titre original" value={work.originalTitle} />
        <Fact label="Langue d’origine" value={work.language} />
        {work.description ? <Body>{work.description}</Body> : null}
        <Button
          label="Modifier l’œuvre et ses auteurs"
          selected={false}
          onPress={() => router.push({ pathname: '/works/[id]', params: { id: data.workId } })}
        />
      </Card>

      <Card title={`Autres éditions (${otherEditions.length})`}>
        {otherEditions.map((other) => (
          <Button
            key={other.id}
            selected={false}
            label={[other.title, other.publisher, other.year, other.copyCount ? plural(other.copyCount, 'exemplaire') : 'non possédée']
              .filter(Boolean)
              .join(', ')}
            onPress={() => router.push({ pathname: '/editions/[id]', params: { id: other.id } })}
          />
        ))}
        <Button
          label="Ajouter une édition de cette œuvre"
          selected={false}
          onPress={() => router.push({ pathname: '/editions/new', params: { workId: data.workId, workTitle: work.title } })}
        />
      </Card>

      <Button label="Supprimer cette édition" tone="danger" selected={false} disabled={deleting} onPress={remove} />
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return value ? (
    <Body>
      {label} : {value}
    </Body>
  ) : null;
}

function describeBlockers({ blockers }: DeletionImpact): string | null {
  const parts = [
    blockers.loans && plural(blockers.loans, 'prêt'),
    blockers.readings && plural(blockers.readings, 'lecture'),
    blockers.wishes && plural(blockers.wishes, 'souhait'),
  ].filter(Boolean);
  return parts.length ? `Des données personnelles y sont liées : ${parts.join(', ')}.` : null;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', gap: 16 },
  cover: { width: 130 },
  summary: { flex: 1, gap: 4 },
  copy: { gap: 8 },
});
