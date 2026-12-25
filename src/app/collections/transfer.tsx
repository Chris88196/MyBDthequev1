import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useContainer } from '@/bootstrap/AppProvider';
import { ChoiceField } from '@/components/form';
import { LoadOnce } from '@/components/LoadOnce';
import { Body, Button, Card, Screen } from '@/components/ui';
import { exportFileName } from '@/features/transfer/fileName';
import { FORMATS, readWorks, writeWorks, type TransferFormat } from '@/features/transfer/format';
import { planImport } from '@/features/transfer/planImport';
import { pickTextFile, shareTextFile } from '@/services/files/transferFiles';
import type { Collection, StoredWork } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

const MAX_ERRORS = 10;
const CHOICES = Object.entries(FORMATS).map(([value, { label }]) => ({ value, label }));

const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;
const works = (count: number) => plural(count, 'œuvre', 'œuvres');

interface Plan {
  name: string;
  additions: StoredWork[];
  duplicates: number;
  errors: string[];
  damagedIsbns: number;
}

export default function TransferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { collections } = useContainer();
  return (
    <LoadOnce load={async () => (await collections.list()).find((each) => each.id === id) ?? null}>
      {(collection) => <Transfer collection={collection} />}
    </LoadOnce>
  );
}

/** Une collection vers un fichier, ou l'inverse. Rien n'est écrit avant l'accord donné sur le résumé. */
function Transfer({ collection: { id, name } }: { collection: Collection }) {
  const { catalog } = useContainer();
  const [format, setFormat] = useState<TransferFormat>('csv');
  const [busy, setBusy] = useState<'export' | 'read' | 'add' | null>(null);
  const [error, setError] = useState<{ from: 'export' | 'import'; text: string } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [added, setAdded] = useState<number | null>(null);

  const attempt = async (step: NonNullable<typeof busy>, task: () => Promise<void>) => {
    setBusy(step);
    setError(null);
    try {
      await task();
    } catch (cause) {
      setError({ from: step === 'export' ? 'export' : 'import', text: errorMessage(cause) });
    } finally {
      setBusy(null);
    }
  };

  const share = () =>
    attempt('export', async () => {
      const all = await catalog.readAll(id);
      if (!all.length) throw new Error('Cette collection est vide : il n’y a rien à exporter.');
      await shareTextFile(exportFileName(name, format, new Date()), writeWorks(format, name, all), FORMATS[format].mimeType);
    });

  const read = () =>
    attempt('read', async () => {
      const file = await pickTextFile();
      if (!file) return;
      setPlan(null);
      setAdded(null);
      const { works: found, ...problems } = readWorks(file.content);
      setPlan({ name: file.name, ...problems, ...planImport(found, await catalog.readAll(id)) });
    });

  const add = ({ additions }: Plan) =>
    attempt('add', async () => {
      await catalog.addAll(id, additions);
      setPlan(null);
      setAdded(additions.length);
    });

  return (
    <Screen>
      <Card title={`Exporter « ${name} »`}>
        <ChoiceField label="Format" choices={CHOICES} value={format} onChange={(value) => setFormat(value as TransferFormat)} />
        <Button label="Exporter" busy={busy === 'export'} disabled={busy !== null} onPress={share} />
        <Body tone="muted">Toutes les fiches et leurs notes, sans les couvertures.</Body>
        {error?.from === 'export' ? <Body tone="danger">{error.text}</Body> : null}
      </Card>
      <Card title={`Importer dans « ${name} »`}>
        <Button label="Choisir un fichier" selected={false} busy={busy === 'read'} disabled={busy !== null} onPress={read} />
        <Body tone="muted">Un fichier exporté par Bulleo, dans l’un des trois formats. Rien n’est effacé ni remplacé.</Body>
        {error?.from === 'import' ? <Body tone="danger">{error.text}</Body> : null}
        {plan ? (
          <>
            <Body strong>{plan.name}</Body>
            <Body>{`${works(plan.additions.length)} à ajouter`}</Body>
            {plan.duplicates ? <Body>{`${plural(plan.duplicates, 'doublon ignoré', 'doublons ignorés')}`}</Body> : null}
            {plan.damagedIsbns ? (
              <Body tone="danger">
                {`${plural(plan.damagedIsbns, 'ISBN abîmé', 'ISBN abîmés')} par un tableur : ajout sans ISBN.`}
              </Body>
            ) : null}
            {plan.errors.length ? (
              <Body tone="danger">
                {[
                  `${plural(plan.errors.length, 'œuvre illisible, laissée', 'œuvres illisibles, laissées')} de côté :`,
                  ...plan.errors.slice(0, MAX_ERRORS),
                  ...(plan.errors.length > MAX_ERRORS ? [`et ${plan.errors.length - MAX_ERRORS} autres.`] : []),
                ].join('\n')}
              </Body>
            ) : null}
            {plan.additions.length ? (
              <Button label={`Ajouter ${works(plan.additions.length)}`} busy={busy === 'add'} disabled={busy !== null} onPress={() => add(plan)} />
            ) : null}
          </>
        ) : null}
        {added === null ? null : (
          <Body strong>{`${plural(added, 'œuvre ajoutée', 'œuvres ajoutées')}. Pour les couvertures : Paramètres → « Chercher les couvertures manquantes ».`}</Body>
        )}
      </Card>
    </Screen>
  );
}
