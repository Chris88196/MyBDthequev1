import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { useContainer } from '@/bootstrap/AppProvider';
import { Field, type FieldProps } from '@/components/form';
import { Body, Button } from '@/components/ui';
import { parseIsbn } from '@/services/isbn/isbn';
import type { BookInput, CoverChange, ImageRef } from '@/types/catalog';

import { errorMessage } from '@/utils/errors';

import { bookSchema, bookToForm, type BookFormValues } from '../schemas';
import { CoverPicker } from './CoverPicker';
import { FormScreen } from './FormScreen';

interface Props {
  defaults: BookFormValues;
  cover: ImageRef | null;
  /** ISBN à chercher dès l'ouverture. */
  searchIsbn?: string;
  /** `leave` désactive la protection de la saisie, puis navigue. */
  onSubmit: (book: BookInput, cover: CoverChange, leave: (navigate: () => void) => void) => Promise<void>;
}

export function BookForm({ defaults, cover, searchIsbn, onSubmit }: Props) {
  const { catalog, lookup } = useContainer();
  const [change, setChange] = useState<CoverChange>({ kind: 'keep' });
  const form = useForm<BookFormValues, unknown, BookInput>({ resolver: zodResolver(bookSchema), defaultValues: defaults });

  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  /** Ne remplit que les champs vides : ce qui est déjà saisi n'est jamais remplacé. */
  const search = async () => {
    const isbn = parseIsbn(form.getValues('isbn'));
    if (!isbn) return setNotice({ text: 'ISBN incorrect : vérifiez les chiffres.', failed: true });
    setNotice(null);
    setSearching(true);
    try {
      const found = await lookup(isbn);
      if (!found) return setNotice({ text: 'Aucun livre trouvé pour cet ISBN. Remplissez la fiche à la main.', failed: true });
      const values = bookToForm({ ...found.book, isbn });
      const current = form.getValues();
      const hasSeries = Boolean(current.series.trim() || current.volume.trim());
      for (const name of Object.keys(values) as (keyof BookFormValues)[]) {
        if (hasSeries && (name === 'series' || name === 'volume')) continue;
        if (!current[name].trim() && values[name]) form.setValue(name, values[name], { shouldDirty: true, shouldValidate: true });
      }
      const { coverUri } = found;
      if (coverUri && !cover) setChange((now) => (now.kind === 'keep' ? { kind: 'replace', uri: coverUri } : now));
      setNotice({ text: `Fiche trouvée${coverUri || cover ? '' : ', sans couverture'}. Vérifiez puis enregistrez.`, failed: false });
    } catch (cause) {
      setNotice({ text: errorMessage(cause), failed: true });
    } finally {
      setSearching(false);
    }
  };

  const started = useRef(false);
  useEffect(() => {
    if (!searchIsbn || started.current) return;
    started.current = true;
    form.setValue('isbn', searchIsbn, { shouldDirty: true });
    void search();
  });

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
      {field('isbn', { label: 'ISBN', autoCapitalize: 'characters' })}
      <Button label={searching ? 'Recherche en cours…' : 'Remplir avec internet'} selected={false} busy={searching} onPress={search} />
      {notice ? <Body tone={notice.failed ? 'danger' : 'muted'}>{notice.text}</Body> : null}
      {field('title', { label: 'Titre' })}
      {field('series', { label: 'Série (facultatif)', suggest: (text) => catalog.suggest('series', text) })}
      {field('volume', { label: 'Tome', keyboardType: 'number-pad' })}
      {field('authors', {
        label: 'Auteur', autoCapitalize: 'words', placeholder: 'Plusieurs : séparez par une virgule', suggest: suggestAuthors,
      })}
      {field('publisher', { label: 'Éditeur', autoCapitalize: 'words', suggest: (text) => catalog.suggest('publishers', text) })}
      {field('year', { label: 'Année de parution', keyboardType: 'number-pad' })}
      {field('summary', { label: 'Résumé', multiline: true })}
      <CoverPicker current={cover} change={change} onChange={setChange} />
    </FormScreen>
  );
}
