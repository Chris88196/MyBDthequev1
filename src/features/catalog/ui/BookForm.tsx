import { zodResolver } from '@hookform/resolvers/zod';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { useContainer } from '@/bootstrap/AppProvider';
import { ChoiceField, Field, type FieldProps } from '@/components/form';
import { Body, Button } from '@/components/ui';
import { useQuery } from '@/hooks/useQuery';
import { parseIsbn } from '@/services/isbn/isbn';
import type { BookInput, CoverChange, ImageRef } from '@/types/catalog';

import { errorMessage } from '@/utils/errors';

import { bookSchema, bookToForm, type BookFormValues } from '../schemas';
import { CoverPicker } from './CoverPicker';
import { FormScreen } from './FormScreen';
import { SearchingLogo } from './SearchingLogo';

interface Props {
  defaults: BookFormValues;
  cover: ImageRef | null;
  /** Onglet Ajouter : bandeau, bloc de recherche, et ISBN à chercher à chaque nouvelle demande. */
  tab?: { header: ReactNode; top: ReactNode; request: { isbn: string } | null };
  /** `leave` désactive la protection de la saisie, puis navigue. */
  onSubmit: (book: BookInput, cover: CoverChange, leave: (navigate: () => void) => void) => Promise<void>;
}

export function BookForm({ defaults, cover, tab, onSubmit }: Props) {
  const { catalog, collections, lookup } = useContainer();
  const { data: choices } = useQuery(collections.list);
  const [change, setChange] = useState<CoverChange>({ kind: 'keep' });
  const form = useForm<BookFormValues, unknown, BookInput>({ resolver: zodResolver(bookSchema), defaultValues: defaults });

  const title = useWatch({ control: form.control, name: 'title' });
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);

  /** Ce que la dernière recherche a rempli, et pour quel ISBN. */
  const filled = useRef<{ isbn: string; values: Partial<BookFormValues>; coverUri: string | null } | null>(null);
  const latest = useRef(0);
  /**
   * Change à chaque recherche de l'onglet Ajouter, pour recréer les champs avec leur valeur. Au retour des résultats,
   * l'onglet est encore recouvert : Android n'affiche pas un texte changé à ce moment-là.
   */
  const [round, setRound] = useState(0);

  /** Une autre œuvre est cherchée : ce qui venait de la précédente ne doit pas s'y mélanger. La saisie à la main reste. */
  const forgetFound = (isbn: string) => {
    const before = filled.current;
    if (!before || before.isbn === isbn) return;
    filled.current = null;
    for (const [name, value] of Object.entries(before.values) as [keyof BookFormValues, string][]) {
      if (form.getValues(name) === value) form.setValue(name, '', { shouldDirty: true });
    }
    setChange((current) => (current.kind === 'replace' && current.uri === before.coverUri ? { kind: 'keep' } : current));
  };

  /** Ce qui est trouvé remplace la saisie, couverture comprise ; ce qui ne l'est pas la laisse intacte. */
  const search = async () => {
    const isbn = parseIsbn(form.getValues('isbn'));
    if (!isbn) return setNotice({ text: 'ISBN incorrect : vérifiez les chiffres.', failed: true });
    const request = ++latest.current;
    const outdated = () => request !== latest.current;
    forgetFound(isbn);
    setNotice(null);
    setSearching(true);
    if (tab) setRound(request);
    try {
      const found = await lookup.findByIsbn(isbn);
      if (outdated()) return;
      if (!found) return setNotice({ text: 'Aucune œuvre trouvée pour cet ISBN. Remplissez la fiche à la main.', failed: true });
      const values = bookToForm({ ...found.book, isbn, collectionId: form.getValues('collectionId') });
      const { isbn: _isbn, collectionId: _collection, ...others } = values;
      filled.current = { isbn, values: Object.fromEntries(Object.entries(others).filter(([, value]) => value)), coverUri: found.coverUri };
      for (const name of Object.keys(values) as (keyof BookFormValues)[]) {
        // Le tome suit sa série : l'ancien numéro n'a pas de sens dans une autre série.
        const replace = name === 'volume' ? values.series || values.volume : values[name];
        if (replace) form.setValue(name, values[name], { shouldDirty: true, shouldValidate: true });
      }
      const { coverUri } = found;
      if (coverUri) setChange({ kind: 'replace', uri: coverUri });
      setNotice({ text: `Fiche trouvée${coverUri ? '' : ', sans couverture'}. Vérifiez puis enregistrez.`, failed: false });
    } catch (cause) {
      if (!outdated()) setNotice({ text: errorMessage(cause), failed: true });
    } finally {
      if (!outdated()) setSearching(false);
    }
  };

  const request = tab?.request ?? null;
  const started = useRef<typeof request>(null);
  useEffect(() => {
    if (!request || started.current === request) return;
    started.current = request;
    form.setValue('isbn', request.isbn, { shouldDirty: true, shouldValidate: true });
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
      // Le titre est le seul champ obligatoire.
      submitOnTop={title.trim() !== '' && !searching}
      tab={tab}
      extraDirty={change.kind !== 'keep'}
      onSubmit={(book, leave) => onSubmit(book, change, leave)}>
      {tab && searching ? <SearchingLogo /> : null}
      <Fragment key={round}>
        {field('isbn', {
          label: 'ISBN',
          autoCapitalize: 'characters',
          action: tab ? undefined : (
            <Button
              label="Remplir"
              accessibilityLabel="Remplir avec internet"
              icon={{ ios: 'globe', android: 'travel_explore' }}
              selected={false}
              busy={searching}
              onPress={search}
            />
          ),
        })}
        {notice ? <Body tone={notice.failed ? 'danger' : 'muted'}>{notice.text}</Body> : null}
        <CoverPicker current={cover} change={change} onChange={setChange} />
        <Controller
          control={form.control}
          name="collectionId"
          render={({ field: input }) =>
            // Avec une seule collection, il n'y a rien à choisir ; dans l'onglet Ajouter, c'est le bandeau qui choisit.
            !tab && choices && (choices.length > 1 || !input.value) ? (
              <ChoiceField
                label="Collection"
                singleLine
                choices={choices.map(({ id, name }) => ({ value: id, label: name }))}
                value={input.value}
                onChange={input.onChange}
              />
            ) : (
              <></>
            )
          }
        />
        {field('title', { label: 'Titre' })}
        {field('series', { label: 'Série (facultatif)', suggest: (text) => catalog.suggest('series', text) })}
        {field('volume', { label: 'Tome', keyboardType: 'number-pad' })}
        {field('authors', {
          label: 'Auteur', autoCapitalize: 'words', placeholder: 'Plusieurs : séparez par une virgule', suggest: suggestAuthors,
        })}
        {field('publisher', { label: 'Éditeur', autoCapitalize: 'words', suggest: (text) => catalog.suggest('publishers', text) })}
        {field('year', { label: 'Année de parution', keyboardType: 'number-pad' })}
        {field('summary', { label: 'Résumé', multiline: true })}
      </Fragment>
    </FormScreen>
  );
}
