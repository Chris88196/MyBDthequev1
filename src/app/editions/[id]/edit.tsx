import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useContainer } from '@/bootstrap/AppProvider';
import { LoadOnce } from '@/components/LoadOnce';
import { editionSchema, editionToForm, emptyCopy, emptyWork } from '@/features/catalog/schemas';
import { CoverPicker } from '@/features/catalog/ui/CoverPicker';
import { EditionFields, type CatalogForm } from '@/features/catalog/ui/fields';
import { FormScreen } from '@/features/catalog/ui/FormScreen';
import type { CoverChange, EditionDetails } from '@/types/catalog';

export default function EditEditionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  return <LoadOnce load={() => catalog.getEdition(id)}>{(details) => <EditionEditor details={details} />}</LoadOnce>;
}

const schema = z.object({ edition: editionSchema });

function EditionEditor({ details }: { details: EditionDetails }) {
  const { catalog } = useContainer();
  const router = useRouter();
  const [cover, setCover] = useState<CoverChange>({ kind: 'keep' });
  const form = useForm<CatalogForm, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema) as never, // seule la partie « édition » est validée et enregistrée
    defaultValues: { work: emptyWork, edition: editionToForm(details.edition), copy: emptyCopy },
  });
  return (
    <FormScreen
      form={form}
      submitLabel="Enregistrer"
      extraDirty={cover.kind !== 'keep'}
      onSubmit={async (values, leave) => {
        await catalog.updateEdition(details.id, values.edition, cover);
        leave(() => router.back());
      }}>
      <CoverPicker current={details.cover} change={cover} onChange={setCover} />
      <EditionFields suggest={catalog.suggest} />
    </FormScreen>
  );
}
