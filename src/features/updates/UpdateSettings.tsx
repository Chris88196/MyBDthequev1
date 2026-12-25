import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { useContainer } from '@/bootstrap/AppProvider';
import { ChoiceField, Field } from '@/components/form';
import { Body, Button, Card } from '@/components/ui';

import { PAUSE_NOTE } from './labels';
import { UpdateBanner } from './UpdateBanner';
import { useUpdates } from './useUpdates';

const YES_NO = [{ value: 'yes', label: 'Oui' }, { value: 'no', label: 'Non' }];
const AUTOMATIC = [
  { key: 'updateBooksAfterImport', label: 'Compléter les œuvres après un import' },
  { key: 'updateSeriesAfterImport', label: 'Mettre à jour les séries après un import' },
] as const;
/** L'adresse voyage dans un en-tête : lettres sans accents seulement. */
const emailSchema = z.union([z.literal(''), z.email().regex(/^[\x21-\x7e]+$/).max(200)]);

/** Paramètres : mises à jour depuis internet, à la main ou après un import. */
export function UpdateSettings() {
  const { settings, saveContact } = useContainer();
  const { start, state } = useUpdates();
  const router = useRouter();
  const [values, setValues] = useState<Record<(typeof AUTOMATIC)[number]['key'], boolean> | null>(null);
  const [email, setEmail] = useState('');
  const [emailState, setEmailState] = useState<'saved' | 'invalid' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = state.status === 'running';

  useEffect(() => {
    Promise.all([settings.get('updateBooksAfterImport'), settings.get('updateSeriesAfterImport'), settings.get('contactEmail')]).then(
      ([books, series, contact]) => {
        setValues({ updateBooksAfterImport: books ?? true, updateSeriesAfterImport: series ?? true });
        setEmail(contact ?? '');
      },
      () => setError('Réglage illisible.'),
    );
  }, [settings]);

  const attempt = async (task: () => Promise<void>) => {
    try {
      await task();
      setError(null);
    } catch {
      setError('Le réglage n’a pas pu être enregistré.');
    }
  };
  const saveEmail = () => {
    const parsed = emailSchema.safeParse(email.trim());
    if (!parsed.success) return setEmailState('invalid');
    void attempt(async () => {
      await saveContact(parsed.data);
      setEmailState('saved');
    });
  };

  return (
    <>
      <Card title="Mises à jour depuis internet">
        <UpdateBanner />
        <Body tone="muted">
          Œuvres : cherche les champs vides et la couverture d’après l’ISBN, sans rien remplacer. Séries : cherche le nombre d’albums et une vignette.
        </Body>
        <Button label="Mettre à jour les œuvres" disabled={busy} onPress={() => router.push('/books-update')} />
        <Button
          label="Mettre à jour les séries"
          disabled={busy}
          onPress={() => {
            start([{ kind: 'series' }]);
            router.push('/updates');
          }}
        />
        {state.phases.length && !busy ? <Button label="Résultat de la dernière mise à jour" selected={false} onPress={() => router.push('/updates')} /> : null}
        <Body tone="muted">{PAUSE_NOTE}</Body>
        {values
          ? AUTOMATIC.map(({ key, label }) => (
              <ChoiceField
                key={key}
                label={label}
                choices={YES_NO}
                value={values[key] ? 'yes' : 'no'}
                onChange={(value) =>
                  attempt(async () => {
                    await settings.set(key, value === 'yes');
                    // Deux réglages touchés coup sur coup ne doivent pas s'annuler.
                    setValues((current) => current && { ...current, [key]: value === 'yes' });
                  })
                }
              />
            ))
          : null}
        {error ? <Body tone="danger">{error}</Body> : null}
      </Card>
      <Card title="Adresse de contact">
        <Body tone="muted">
          Facultatif. Wikipédia et Open Library demandent une adresse e-mail aux applications et répondent alors bien plus vite. Elle reste sur ce
          téléphone et n’est envoyée qu’à ces deux sites, avec chaque recherche.
        </Body>
        <Field
          label="E-mail"
          value={email}
          keyboardType="email-address"
          autoCapitalize="none"
          onChangeText={(text) => {
            setEmail(text);
            setEmailState(null);
          }}
          error={emailState === 'invalid' ? 'Adresse incorrecte.' : undefined}
        />
        <Button label="Enregistrer l’adresse" selected={false} onPress={saveEmail} />
        {emailState === 'saved' ? <Body tone="muted">{email.trim() ? 'Adresse enregistrée.' : 'Aucune adresse ne sera envoyée.'}</Body> : null}
      </Card>
    </>
  );
}
