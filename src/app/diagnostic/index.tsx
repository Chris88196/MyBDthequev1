import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContainer, type Container } from '@/bootstrap/AppProvider';
import { Body, Button, Card, Screen } from '@/components/ui';
import { runZipBenchmark } from '@/services/archive/zipBenchmark';
import { measureLargeCatalog } from '@/services/library/catalogBenchmarkDatabase';
import { localTextRecognition } from '@/services/ocr/textRecognition';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function DiagnosticScreen() {
  return (
    <Screen>
      <DatabaseCard />
      <SpeedCard />
      <OcrCard />
      <ZipCard />
    </Screen>
  );
}

function DatabaseCard() {
  const { diagnostics } = useContainer();
  const [info, setInfo] = useState<Awaited<ReturnType<Container['diagnostics']['database']>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    diagnostics.database().then(setInfo, (cause) => setError(messageOf(cause)));
  }, [diagnostics]);
  return (
    <Card title="Base de données">
      {error ? <Body tone="danger">{error}</Body> : null}
      {info ? (
        <>
          <Body>Schéma version {info.schemaVersion}</Body>
          <Body>SQLite {info.sqliteVersion}</Body>
          <Body tone={info.foreignKeys ? 'default' : 'danger'}>
            Contrôle des relations : {info.foreignKeys ? 'actif' : 'INACTIF'}
          </Body>
          <Body tone={info.problems.length ? 'danger' : 'default'}>
            Intégrité : {info.problems.length ? info.problems.join(' ; ') : 'correcte'}
          </Body>
        </>
      ) : null}
    </Card>
  );
}

const BOOKS = 10_000;
const TARGET_MS = 200;

function SpeedCard() {
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null);
  const run = async () => {
    setResult(null);
    setProgress('Préparation');
    try {
      const timings = await measureLargeCatalog(BOOKS, setProgress);
      const failed = timings.some(({ milliseconds }) => milliseconds > TARGET_MS);
      setResult({
        text:
          timings.map(({ label, milliseconds }) => `${label} : ${milliseconds} ms`).join('\n') +
          `\nObjectif de ${TARGET_MS} ms ${failed ? 'dépassé' : 'respecté'}.`,
        failed,
      });
    } catch (cause) {
      setResult({ text: messageOf(cause), failed: true });
    } finally {
      setProgress(null);
    }
  };
  return (
    <Card title="Vitesse avec 10 000 œuvres">
      <Body tone="muted">Utilise une base temporaire d’œuvres inventées, puis l’efface. Vos œuvres ne sont pas touchées.</Body>
      <Button label="Mesurer la vitesse" busy={progress !== null} onPress={run} />
      {progress ? <Body>{progress}</Body> : null}
      {result ? <Body tone={result.failed ? 'danger' : 'default'}>{result.text}</Body> : null}
    </Card>
  );
}

function OcrCard() {
  const { images, recentImages } = useContainer();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);

  const refresh = useCallback(
    async () => setThumbnails(await Promise.all((await recentImages(6)).map(images.thumbnailUri))),
    [images, recentImages],
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial asynchrone
    refresh().catch((cause) => setResult({ text: messageOf(cause), failed: true }));
  }, [refresh]);

  const analyse = async (source: 'camera' | 'library') => {
    setBusy(true);
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        throw new Error("L'accès à l'appareil photo est refusé. Autorisez-le dans les réglages du téléphone.");
      }
      const picked =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      const asset = picked.assets?.[0];
      if (picked.canceled || !asset) return;
      const image = await images.storeCover(asset.uri, { attach: async (_tx, stored) => stored });
      await refresh();
      const start = performance.now();
      const blocks = await localTextRecognition.recognize(images.uri(image));
      const duration = Math.round(performance.now() - start);
      const text = blocks.map((block) => block.text).join('\n') || '(aucun texte)';
      setResult({
        text: `${image.width} × ${image.height}, ${Math.round(image.fileSize / 1024)} Ko\nReconnu en ${duration} ms :\n\n${text}`,
        failed: false,
      });
    } catch (cause) {
      setResult({ text: messageOf(cause), failed: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Images et reconnaissance de texte">
      <Button label="Photographier une couverture" busy={busy} onPress={() => analyse('camera')} />
      <Button label="Choisir une image" selected={false} disabled={busy} onPress={() => analyse('library')} />
      {result ? <Body tone={result.failed ? 'danger' : 'default'}>{result.text}</Body> : null}
      <Body tone="muted">
        {thumbnails.length
          ? 'Dernières images enregistrées. Elles doivent réapparaître après un redémarrage :'
          : 'Aucune image enregistrée.'}
      </Body>
      <View style={styles.thumbnails}>
        {thumbnails.map((uri) => (
          <Image key={uri} source={uri} style={styles.thumbnail} contentFit="cover" accessibilityLabel="Couverture" />
        ))}
      </View>
    </Card>
  );
}

function ZipCard() {
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ text: string; failed: boolean } | null>(null);
  const run = async (megabytes: number) => {
    setResult(null);
    setProgress('Préparation');
    try {
      const r = await runZipBenchmark(megabytes, setProgress);
      setResult({
        text:
          `${r.files} images, ${Math.round(r.megabytes)} Mo\n` +
          `Écriture : ${r.writeSeconds.toFixed(1)} s (${Math.round(r.megabytes / r.writeSeconds)} Mo/s)\n` +
          `Vérification : ${r.readSeconds.toFixed(1)} s (${Math.round(r.megabytes / r.readSeconds)} Mo/s)`,
        failed: false,
      });
    } catch (cause) {
      setResult({ text: messageOf(cause), failed: true });
    } finally {
      setProgress(null);
    }
  };
  const busy = progress !== null;
  return (
    <Card title="Archive ZIP">
      <Body tone="muted">Crée une archive temporaire de fausses images, la vérifie, puis la supprime.</Body>
      <Button label="Tester avec 100 Mo" disabled={busy} onPress={() => run(100)} />
      <Button label="Tester avec 1 Go" selected={false} disabled={busy} onPress={() => run(1000)} />
      {progress ? <Body>{progress}</Body> : null}
      {result ? <Body tone={result.failed ? 'danger' : 'default'}>{result.text}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  thumbnails: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbnail: { width: 80, height: 110, borderRadius: 6 },
});
