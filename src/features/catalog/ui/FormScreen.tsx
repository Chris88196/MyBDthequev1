import { usePreventRemove } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { type FieldValues, type UseFormReturn } from 'react-hook-form';
import { Alert } from 'react-native';

import { Body, Button, Screen } from '@/components/ui';
import { errorMessage } from '@/utils/errors';

interface Props<I extends FieldValues, O> {
  form: UseFormReturn<I, unknown, O>;
  submitLabel: string;
  /** `leave` désactive la protection de la saisie, puis navigue. */
  onSubmit: (values: O, leave: (navigate: () => void) => void) => Promise<void>;
  /** Modification hors formulaire, par exemple la couverture. */
  extraDirty?: boolean;
  /** Répète le bouton d'enregistrement en haut du formulaire. */
  submitOnTop?: boolean;
  /** Sous le bouton d'enregistrement. */
  footer?: (leave: (navigate: () => void) => void) => ReactNode;
  /** Formulaire d'un onglet : bandeau fixe et contenu au-dessus. Changer d'onglet garde la saisie, rien n'est à protéger. */
  tab?: { header: ReactNode; top: ReactNode };
  children: ReactNode;
}

/** Cadre commun des formulaires : validation, erreurs et protection de la saisie non enregistrée. */
export function FormScreen<I extends FieldValues, O>({ form, submitLabel, onSubmit, extraDirty = false, submitOnTop = false, footer, tab, children }: Props<I, O>) {
  const [error, setError] = useState<string | null>(null);
  /** Bouton touché : l'erreur s'affiche à côté de lui. */
  const [origin, setOrigin] = useState<'top' | 'bottom'>('bottom');
  const [left, setLeft] = useState(false);
  const { isDirty, isSubmitting } = form.formState;

  const allowLeaving = usePreventRemove((isDirty || extraDirty) && !left && !tab, ({ repeat }) =>
    Alert.alert('Abandonner la saisie ?', 'Les modifications ne sont pas enregistrées.', [
      { text: 'Continuer', style: 'cancel' },
      {
        text: 'Abandonner',
        style: 'destructive',
        onPress: () => {
          setLeft(true);
          repeat();
        },
      },
    ]),
  );

  const leave = (navigate: () => void) => {
    setLeft(true);
    allowLeaving();
    navigate();
  };

  const submit = form.handleSubmit(
    async (values) => {
      setError(null);
      try {
        await onSubmit(values, leave);
      } catch (cause) {
        setError(`Enregistrement impossible : ${errorMessage(cause)}`);
      }
    },
    // Le champ fautif peut être loin du bouton : on répète ici ce qu'il faut corriger.
    (errors) => setError(['À corriger :', ...errorMessages(errors)].join('\n')),
  );

  const button = (place: typeof origin) => (
    <>
      {error && origin === place ? <Body tone="danger">{error}</Body> : null}
      <Button
        label={submitLabel}
        busy={isSubmitting}
        onPress={() => {
          setOrigin(place);
          void submit();
        }}
      />
    </>
  );

  return (
    <Screen header={tab?.header}>
      {tab?.top}
      {submitOnTop || (error && origin === 'top') ? button('top') : null}
      {children}
      {button('bottom')}
      {footer?.(leave)}
    </Screen>
  );
}

function errorMessages(errors: object): string[] {
  return Object.values(errors).flatMap((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return [];
    if ('message' in entry && typeof entry.message === 'string') return [entry.message];
    return errorMessages(entry);
  });
}
