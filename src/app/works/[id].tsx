import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useContainer } from '@/bootstrap/AppProvider';
import { LoadOnce } from '@/components/LoadOnce';
import { emptyCopy, emptyEdition, workSchema, workToForm } from '@/features/catalog/schemas';
import { WorkFields, type CatalogForm } from '@/features/catalog/ui/fields';
import { FormScreen } from '@/features/catalog/ui/FormScreen';
import type { WorkInput } from '@/types/catalog';

export default function EditWorkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  return <LoadOnce load={() => catalog.getWork(id)}>{(work) => <WorkEditor id={id} work={work} />}</LoadOnce>;
}

const schema = z.object({ work: workSchema });

function WorkEditor({ id, work }: { id: string; work: WorkInput }) {
  const { catalog } = useContainer();
  const router = useRouter();
  const form = useForm<CatalogForm, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema) as never, // seule la partie « œuvre » est validée et enregistrée
    defaultValues: { work: workToForm(work), edition: emptyEdition, copy: emptyCopy },
  });
  return (
    <FormScreen
      form={form}
      submitLabel="Enregistrer"
      onSubmit={async (values, leave) => {
        await catalog.updateWork(id, values.work);
        leave(() => router.back());
      }}>
      <WorkFields suggest={catalog.suggest} />
    </FormScreen>
  );
}
