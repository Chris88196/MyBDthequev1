import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';

const TIMEOUT_MS = 15_000;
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

export const getText = (url: string) =>
  withTimeout(async (signal) => {
    const response = await fetch(url, { headers, signal });
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return response.text();
  });

export const downloadToCache = (url: string) =>
  withTimeout(async (signal) => {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, `couverture-${randomUUID()}.jpg`), { headers, signal });
    return file.uri;
  });
