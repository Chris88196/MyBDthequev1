import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { useContainer } from '@/bootstrap/AppProvider';
import { Field, type FieldProps } from '@/components/form';
import type { BookInput, CoverChange, ImageRef } from '@/types/catalog';

import { bookSchema, type BookFormValues } from '../schemas';
import { CoverPicker } from './CoverPicker';
import { FormScreen } from './FormScreen';

interface Props {
  defaults: BookFormValues;
  cover: ImageRef | null;
  /** `leave` désactive la protection de la saisie, puis navigue. */
  onSubmit: (book: BookInput, cover: CoverChange, leave: (navigate: () => void) => void) => Promise<void>;
}

export function BookForm({ defaults, cover, onSubmit }: Props) {
  const { catalog } = useContainer();
  const [change, setChange] = useState<CoverChange>({ kind: 'keep' });
  const form = useForm<BookFormValues, unknown, BookInput>({ resolver: zodResolver(bookSchema), defaultValues: defaults });

  const field = (name: keyof BookFormValues, props: Omit<FieldProps, 'value' | 'onChangeText'>) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field: input, fieldState }) => (
        <Field {...props} value={input.value} onChangeText={input.onChange} onBlur={input.onBlur} error={fieldState.error?.message} />
      )}
    />
  );

  /** Seul le dernier nom de la liste est complété. */
  const suggestAuthors = async (text: string) => {
    const start = text.lastIndexOf(',') + 1;
    const names = await catalog.suggest('authors', text.slice(start));
    return names.map((name) => (start ? `${text.slice(0, start)} ${name}` : name));
  };

  return (
    <FormScreen
      form={form}
      submitLabel="Enregistrer"
      extraDirty={change.kind !== 'keep'}
      onSubmit={(book, leave) => onSubmit(book, change, leave)}>
      {field('title', { label: 'Titre' })}
      {field('authors', {
        label: 'Auteur', autoCapitalize: 'words', placeholder: 'Plusieurs : séparez par une virgule', suggest: suggestAuthors,
      })}
      {field('publisher', { label: 'Éditeur', autoCapitalize: 'words', suggest: (text) => catalog.suggest('publishers', text) })}
      {field('year', { label: 'Année de parution', keyboardType: 'number-pad' })}
      {field('isbn', { label: 'ISBN', autoCapitalize: 'characters' })}
      {field('summary', { label: 'Résumé', multiline: true })}
      <CoverPicker current={cover} change={change} onChange={setChange} />
    </FormScreen>
  );
}
