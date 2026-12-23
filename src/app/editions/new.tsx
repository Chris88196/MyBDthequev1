import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert } from 'react-native';
import { z } from 'zod';

import { useContainer } from '@/bootstrap/AppProvider';
import { Choice } from '@/components/form';
import { Body, Card } from '@/components/ui';
import { copySchema, editionSchema, emptyCopy, emptyEdition, emptyWork, workSchema } from '@/features/catalog/schemas';
import { CoverPicker } from '@/features/catalog/ui/CoverPicker';
import { CopyFields, EditionFields, WorkFields, type CatalogForm } from '@/features/catalog/ui/fields';
import { FormScreen } from '@/features/catalog/ui/FormScreen';
import type { CoverChange } from '@/types/catalog';

const schema = z.object({ work: workSchema, edition: editionSchema, copy: copySchema });

/** Nouvelle œuvre, ou nouvelle édition d'une œuvre existante si `workId` est fourni. */
export default function NewEditionScreen() {
  const { workId, workTitle } = useLocalSearchParams<{ workId?: string; workTitle?: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  const [cover, setCover] = useState<CoverChange>({ kind: 'keep' });
  const [owned, setOwned] = useState<'YES' | 'NO'>('YES');
  const form = useForm<CatalogForm, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    // Le titre de l'œuvre existante satisfait la validation ; il n'est pas réécrit.
    defaultValues: { work: { ...emptyWork, title: workTitle ?? '' }, edition: emptyEdition, copy: emptyCopy },
  });

  return (
    <>
      <Stack.Screen options={{ title: workId ? 'Nouvelle édition' : 'Nouvel album ou livre' }} />
      <FormScreen
        form={form}
        submitLabel="Enregistrer"
        extraDirty={cover.kind === 'replace'}
        onSubmit={async (values, leave) => {
          const known = values.edition.isbn ? (await catalog.findByIsbn(values.edition.isbn))[0] : undefined;
          if (known) {
            const choice = await askAboutKnownIsbn(known.title);
            if (choice === 'cancel') return;
            if (choice === 'open') {
              leave(() => router.replace({ pathname: '/editions/[id]', params: { id: known.id } }));
              return;
            }
          }
          const id = await catalog.create({
            work: workId ? { id: workId } : { input: values.work },
            edition: values.edition,
            copy: owned === 'YES' ? values.copy : null,
            coverUri: cover.kind === 'replace' ? cover.uri : null,
          });
          leave(() => router.replace({ pathname: '/editions/[id]', params: { id } }));
        }}>
        {workId ? <Body>Œuvre : {workTitle}</Body> : <WorkFields suggest={catalog.suggest} />}
        <CoverPicker current={null} change={cover} onChange={setCover} />
        <EditionFields suggest={catalog.suggest} />
        <Card title="Mon exemplaire">
          <Choice label="Je le possède" options={{ YES: 'Oui', NO: 'Non' }} value={owned} onChange={setOwned} />
          {owned === 'YES' ? <CopyFields /> : null}
        </Card>
      </FormScreen>
    </>
  );
}

function askAboutKnownIsbn(title: string): Promise<'cancel' | 'open' | 'create'> {
  return new Promise((resolve) =>
    Alert.alert(
      'ISBN déjà enregistré',
      `« ${title} » porte le même ISBN. Pour un second exemplaire, ouvrez sa fiche.`,
      [
        { text: 'Annuler', style: 'cancel', onPress: () => resolve('cancel') },
        { text: 'Créer quand même', onPress: () => resolve('create') },
        { text: 'Ouvrir la fiche', onPress: () => resolve('open') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    ),
  );
}
