import { zodResolver } from '@hookform/resolvers/zod';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Field } from '@/components/form';
import { LoadOnce } from '@/components/LoadOnce';
import { Body, Button, Card } from '@/components/ui';
import { collectionSchema } from '@/features/catalog/schemas';
import { FormScreen } from '@/features/catalog/ui/FormScreen';
import { useQuery } from '@/hooks/useQuery';
import type { Collection } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

/** Sans `id` : nouvelle collection. Avec : renommer ou supprimer. */
export default function EditCollectionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { collections } = useContainer();
  return (
    <>
      <Stack.Screen options={{ title: id ? 'Modifier la collection' : 'Nouvelle collection' }} />
      {id ? (
        <LoadOnce load={async () => {
            const all = await collections.list();
            const collection = all.find((each) => each.id === id);
            return collection ? { collection, isLast: all.length < 2 } : null;
          }}>
          {(loaded) => <CollectionForm {...loaded} />}
        </LoadOnce>
      ) : (
        <CollectionForm collection={null} isLast={false} />
      )}
    </>
  );
}

function CollectionForm({ collection, isLast }: { collection: Collection | null; isLast: boolean }) {
  const { collections } = useContainer();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const form = useForm({ resolver: zodResolver(collectionSchema), defaultValues: { name: collection?.name ?? '' } });

  const remove = async (id: string, leave: (navigate: () => void) => void) => {
    setDeleting(true);
    try {
      await collections.delete(id);
      leave(() => router.back());
    } catch (cause) {
      setDeleting(false);
      Alert.alert('Suppression impossible', errorMessage(cause));
    }
  };
  const obstacle = collection?.books
    ? 'Pour la supprimer, changez d’abord ses œuvres de collection, ou supprimez-les.'
    : isLast
      ? 'Elle ne peut pas être supprimée : il faut garder au moins une collection.'
      : null;

  const { data: all } = useQuery(collections.list);
  const place = all && collection ? all.findIndex(({ id }) => id === collection.id) : -1;
  const move = (id: string, step: -1 | 1) =>
    collections.move(id, step).catch((cause) => Alert.alert('Déplacement impossible', errorMessage(cause)));

  return (
    <FormScreen
      form={form}
      submitLabel="Enregistrer"
      onSubmit={async ({ name }, leave) => {
        await (collection ? collections.rename(collection.id, name) : collections.create(name));
        leave(() => router.back());
      }}
      footer={(leave) =>
        collection ? (
          <>
            {all && all.length > 1 && place >= 0 ? (
              <Card title="Ordre">
                <Body>{`Position ${place + 1} sur ${all.length} : ${all.map(({ name }) => name).join(', ')}`}</Body>
                <Button label="↑ Monter" selected={false} disabled={place === 0} onPress={() => move(collection.id, -1)} />
                <Button label="↓ Descendre" selected={false} disabled={place === all.length - 1} onPress={() => move(collection.id, 1)} />
              </Card>
            ) : null}
            <Button
              label="Importer ou exporter"
              selected={false}
              onPress={() => router.push({ pathname: '/collections/transfer', params: { id: collection.id } })}
            />
            <Button
              label="Supprimer la collection"
              tone="danger"
              selected={false}
              disabled={deleting || obstacle !== null}
              onPress={() =>
                Alert.alert(`Supprimer « ${collection.name} » ?`, 'Cette collection est vide.', [
                  { text: 'Annuler', style: 'cancel' },
                  { text: 'Supprimer', style: 'destructive', onPress: () => remove(collection.id, leave) },
                ])
              }
            />
            {obstacle ? <Body tone="muted">{obstacle}</Body> : null}
          </>
        ) : null
      }>
      <Controller
        control={form.control}
        name="name"
        render={({ field, fieldState }) => (
          <Field
            label="Nom de la collection"
            placeholder="Par exemple : Collection de Jean"
            autoCapitalize="sentences"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
    </FormScreen>
  );
}
