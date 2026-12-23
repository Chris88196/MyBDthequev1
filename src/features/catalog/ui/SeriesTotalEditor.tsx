import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Field } from '@/components/form';
import { Body, Button } from '@/components/ui';
import type { SeriesSummary } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

interface Props {
  series: Pick<SeriesSummary, 'total' | 'totalIsManual'>;
  onSave: (total: number | null) => Promise<void>;
}

/** Correction du nombre d'albums. Un champ vidé rend la main à la recherche en ligne. */
export function SeriesTotalEditor({ series, onSave }: Props) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  if (text === null) {
    return (
      <Button label="Corriger le nombre d’albums" selected={false} onPress={() => setText(series.total ? String(series.total) : '')} />
    );
  }
  const close = () => {
    setText(null);
    setError(undefined);
  };
  const save = async () => {
    const value = text.trim();
    if (value && !/^[1-9]\d{0,3}$/.test(value)) return setError('Nombre attendu : par exemple 24.');
    setSaving(true);
    try {
      await onSave(value ? Number(value) : null);
      close();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={styles.block}>
      <Field label="Nombre d’albums parus" value={text} onChangeText={setText} keyboardType="number-pad" error={error} />
      <Body tone="muted">Votre nombre est gardé lors des mises à jour. Videz le champ pour revenir au nombre trouvé sur internet.</Body>
      <Button label="Enregistrer le nombre" busy={saving} onPress={save} />
      <Button label="Annuler" selected={false} onPress={close} />
    </View>
  );
}

const styles = StyleSheet.create({ block: { gap: 12 } });
