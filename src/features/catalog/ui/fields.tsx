import { useFieldArray, useFormContext, Controller } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Choice, Field } from '@/components/form';
import { Button, Card } from '@/components/ui';

import { conditionLabels, editionTypeLabels, roleLabels, workTypeLabels } from '../labels';
import type { CopyForm, EditionForm, WorkForm } from '../schemas';

export interface CatalogForm {
  work: WorkForm;
  edition: EditionForm;
  copy: CopyForm;
}
type Suggest = (kind: 'authors' | 'publishers', text: string) => Promise<string[]>;

type TextPath =
  | `work.${'title' | 'originalTitle' | 'genre' | 'language' | 'description'}`
  | `work.authors.${number}.name`
  | `edition.${'title' | 'isbn' | 'publisher' | 'publicationDate' | 'pageCount' | 'format' | 'language'}`
  | `copy.${'acquisitionDate' | 'purchasePriceCents' | 'location' | 'comment'}`;

function TextField({ name, ...props }: { name: TextPath } & Omit<Parameters<typeof Field>[0], 'value' | 'onChangeText' | 'error' | 'onBlur'>) {
  const { control } = useFormContext<CatalogForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field {...props} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} />
      )}
    />
  );
}

export function WorkFields({ suggest }: { suggest: Suggest }) {
  const { control } = useFormContext<CatalogForm>();
  const authors = useFieldArray({ control, name: 'work.authors' });
  return (
    <>
      <Card title="Œuvre">
        <TextField name="work.title" label="Titre" />
        <Controller
          control={control}
          name="work.workType"
          render={({ field }) => <Choice label="Type" options={workTypeLabels} value={field.value} onChange={field.onChange} />}
        />
        <TextField name="work.genre" label="Genre" placeholder="Policier, aventure…" />
        <TextField name="work.originalTitle" label="Titre original" />
        <TextField name="work.language" label="Langue d’origine" />
        <TextField name="work.description" label="Résumé" multiline />
      </Card>
      <Card title="Auteurs">
        {authors.fields.map((author, index) => (
          <View key={author.id} style={styles.author}>
            <TextField
              name={`work.authors.${index}.name`}
              label={`Auteur ${index + 1}`}
              autoCapitalize="words"
              suggest={(text) => suggest('authors', text)}
            />
            <Controller
              control={control}
              name={`work.authors.${index}.role`}
              render={({ field }) => (
                <Choice label={`Rôle ${index + 1}`} options={roleLabels} value={field.value} onChange={field.onChange} />
              )}
            />
            <Button label={`Retirer l’auteur ${index + 1}`} selected={false} onPress={() => authors.remove(index)} />
          </View>
        ))}
        <Button label="Ajouter un auteur" selected={false} onPress={() => authors.append({ name: '', role: 'AUTHOR' })} />
      </Card>
    </>
  );
}

export function EditionFields({ suggest }: { suggest: Suggest }) {
  const { control } = useFormContext<CatalogForm>();
  return (
    <Card title="Édition">
      <TextField name="edition.isbn" label="ISBN" autoCapitalize="characters" placeholder="978…" />
      <TextField name="edition.publisher" label="Éditeur" autoCapitalize="words" suggest={(text) => suggest('publishers', text)} />
      <TextField name="edition.publicationDate" label="Date de parution" placeholder="2006, 11/2006 ou 03/11/2006" />
      <Controller
        control={control}
        name="edition.editionType"
        render={({ field }) => (
          <Choice label="Type d’édition" options={editionTypeLabels} value={field.value} onChange={field.onChange} />
        )}
      />
      <TextField name="edition.title" label="Titre de cette édition, s’il diffère" />
      <TextField name="edition.pageCount" label="Nombre de pages" keyboardType="number-pad" />
      <TextField name="edition.format" label="Format" placeholder="Cartonné, 24 × 32 cm…" />
      <TextField name="edition.language" label="Langue" />
    </Card>
  );
}

export function CopyFields() {
  const { control } = useFormContext<CatalogForm>();
  return (
    <>
      <TextField name="copy.acquisitionDate" label="Date d’acquisition" placeholder="03/11/2006" />
      <TextField name="copy.purchasePriceCents" label="Prix d’achat (€)" keyboardType="decimal-pad" placeholder="12,50" />
      <Controller
        control={control}
        name="copy.condition"
        render={({ field }) => (
          <Choice label="État" options={conditionLabels} value={field.value} onChange={field.onChange} onClear={() => field.onChange(null)} />
        )}
      />
      <TextField name="copy.location" label="Emplacement" placeholder="Salon, étagère 2…" />
      <TextField name="copy.comment" label="Commentaire" multiline />
    </>
  );
}

const styles = StyleSheet.create({ author: { gap: 10, paddingBottom: 12 } });
