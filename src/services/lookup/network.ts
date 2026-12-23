import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';

const TIMEOUT_MS = 10_000;
const headers = { 'User-Agent': `Bulleo/${Constants.expoConfig?.version ?? '0'}` };

/** Le délai couvre toute la réponse, pas seulement son début. */
async function withTimeout<T>(task: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await task(controller.signal);
  } finally {
    clearTimeout(timer);
  }
}

const RETRY_DELAY_MS = 1000;
const QUICK_FAILURE_MS = 3000;
/** En dessous, ce n'est pas une couverture : certains sites répondent par une image d'un pixel. */
const MIN_COVER_BYTES = 1000;

const fetchText = (url: string) =>
  withTimeout(async (signal) => {
    const response = await fetch(url, { headers, signal });
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return response.text();
  });

/** Second essai après un refus passager. Pas après un long silence : l'attente doublerait pour rien. */
export const getText = (url: string) => {
  const start = Date.now();
  return fetchText(url).catch(async (cause) => {
    if (Date.now() - start > QUICK_FAILURE_MS) throw cause;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return fetchText(url);
  });
};

export const downloadToCache = (url: string) =>
  withTimeout(async (signal) => {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, `couverture-${randomUUID()}.jpg`), { headers, signal });
    if ((file.size ?? 0) < MIN_COVER_BYTES) {
      file.delete();
      throw new Error('Pas de couverture');
    }
    return file.uri;
  });
