import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Card } from '@/components/ui';
import type { CopyInput } from '@/types/catalog';

import { copySchema, copyToForm, emptyCopy, emptyEdition, emptyWork } from '../schemas';
import { CopyFields, type CatalogForm } from './fields';
import { FormScreen } from './FormScreen';

const schema = z.object({ copy: copySchema });

export function CopyEditor({ copy, save }: { copy: CopyInput | null; save: (input: CopyInput) => Promise<unknown> }) {
  const router = useRouter();
  const form = useForm<CatalogForm, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema) as never, // seule la partie « exemplaire » est validée et enregistrée
    defaultValues: { work: emptyWork, edition: emptyEdition, copy: copy ? copyToForm(copy) : emptyCopy },
  });
  return (
    <FormScreen
      form={form}
      submitLabel="Enregistrer"
      onSubmit={async (values, leave) => {
        await save(values.copy);
        leave(() => router.back());
      }}>
      <Card title="Mon exemplaire">
        <CopyFields />
      </Card>
    </FormScreen>
  );
}
