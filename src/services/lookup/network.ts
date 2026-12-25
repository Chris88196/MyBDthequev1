import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { File, FileMode, Paths } from 'expo-file-system';

import { BusyError, parseRetryAfter } from './sourceError';

const TIMEOUT_MS = 10_000;
const APPLICATION = `Bulleo/${Constants.expoConfig?.version ?? '0'}`;
/** Sources qui demandent un moyen de contact, et répondent mieux à qui en donne un. Les autres ne le reçoivent pas. */
const WANTS_CONTACT = /^https:\/\/(?:[^/]+\.)?(?:wikipedia|wikimedia|openlibrary)\.org\//;

let contact: string | null = null;
/** Adresse saisie dans les Paramètres ; null pour n'en donner aucune. */
export const setContact = (email: string | null) => {
  contact = email;
};
export const hasContact = () => contact !== null;

const headersFor = (url: string) => ({
  'User-Agent': contact && WANTS_CONTACT.test(url) ? `${APPLICATION} (${contact})` : APPLICATION,
});

/** Le délai couvre toute la réponse, pas seulement son début. */
async function withTimeout<T>(task: (signal: AbortSignal) => Promise<T>, timeout = TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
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

/** Refus passagers : trop de demandes, ou source momentanément indisponible. */
const BUSY = [429, 502, 503, 504];

export const fetchText = (url: string, timeout?: number) =>
  withTimeout(async (signal) => {
    const response = await fetch(url, { headers: headersFor(url), signal });
    if (BUSY.includes(response.status)) {
      throw new BusyError(response.status, parseRetryAfter(response.headers.get('Retry-After'), Date.now()));
    }
    if (!response.ok) throw new Error(`Réponse ${response.status}`);
    return response.text();
  }, timeout);

/** Second essai après un refus passager. Pas après un long silence : l'attente doublerait pour rien. */
export const getText = (url: string, timeout?: number) => {
  const start = Date.now();
  return fetchText(url, timeout).catch(async (cause) => {
    if (Date.now() - start > QUICK_FAILURE_MS) throw cause;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return fetchText(url, timeout);
  });
};

/** JPEG, PNG ou WebP. La BnF envoie parfois un TIFF, qu'Android ne sait pas lire. */
async function isReadableImage(file: File): Promise<boolean> {
  const handle = file.open(FileMode.ReadOnly);
  try {
    const [a, b, c, d] = await handle.readBytes(4);
    const start = [a, b, c, d].map((byte) => (byte ?? 0).toString(16).padStart(2, '0')).join('');
    return start.startsWith('ffd8ff') || start === '89504e47' || start === '52494646';
  } finally {
    handle.close();
  }
}

export const downloadToCache = (url: string) =>
  withTimeout(async (signal) => {
    const file = await File.downloadFileAsync(url, new File(Paths.cache, `couverture-${randomUUID()}.jpg`), { headers: headersFor(url), signal });
    if ((file.size ?? 0) < MIN_COVER_BYTES) {
      file.delete();
      throw new Error('Pas de couverture');
    }
    if (!(await isReadableImage(file))) {
      file.delete();
      throw new Error('Format d’image illisible');
    }
    return file.uri;
  });
