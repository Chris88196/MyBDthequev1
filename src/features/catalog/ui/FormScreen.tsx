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
  /** Sous le bouton d'enregistrement. */
  footer?: (leave: (navigate: () => void) => void) => ReactNode;
  children: ReactNode;
}

/** Cadre commun des formulaires : validation, erreurs et protection de la saisie non enregistrée. */
export function FormScreen<I extends FieldValues, O>({ form, submitLabel, onSubmit, extraDirty = false, footer, children }: Props<I, O>) {
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const { isDirty, isSubmitting } = form.formState;

  const allowLeaving = usePreventRemove((isDirty || extraDirty) && !left, ({ repeat }) =>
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

  return (
    <Screen>
      {children}
      {error ? <Body tone="danger">{error}</Body> : null}
      <Button label={submitLabel} busy={isSubmitting} onPress={submit} />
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
