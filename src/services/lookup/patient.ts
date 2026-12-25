import { BusyError, StoppedError } from './sourceError';

interface Dependencies {
  fetchText: (url: string, timeout?: number) => Promise<string>;
  download: (url: string) => Promise<string>;
  /** Vrai si une adresse de contact accompagne les demandes : les sources acceptent alors un rythme plus rapide. */
  identified: boolean;
  /** Multiplie ces temps ; en dessous de 1, seulement pour les sources sans limite connue. */
  factor?: number;
  signal: AbortSignal;
}

/**
 * Temps entre deux demandes à une même source, en millisecondes : sans, puis avec une adresse de contact.
 * `strict` : limite constatée, à ne jamais dépasser.
 * Mesuré le 25 décembre 2026 : avec contact, Wikipédia accepte 60 demandes en 30 s ; sans, elle bloque après 10.
 */
const PACES: [url: RegExp, anonymous: number, identified: number, strict: boolean][] = [
  [/^https:\/\/[^/]*wikipedia\.org\//, 3000, 700, true],
  // Les couvertures demandées par ISBN sont limitées à 100 par tranche de 5 minutes ; pas celles demandées par numéro.
  [/^https:\/\/covers\.openlibrary\.org\/b\/isbn\//, 3000, 3000, true],
  [/^https:\/\/[^/]*openlibrary\.org\//, 1000, 400, false],
];
const DEFAULT_PACE = 300;
/** Attentes successives quand la source n'en indique aucune. */
const WAITS_MS = [5_000, 30_000, 60_000, 60_000];
/** Au-delà, mieux vaut passer à la suite et réessayer plus tard. */
const MAX_WAIT_MS = 5 * 60_000;
const NETWORK_RETRY_MS = 1000;
/** Après trois demandes de suite sans réponse, la source est laissée de côté un moment. */
const MAX_SILENCES = 3;
const DOWN_MS = 5 * 60_000;

const hostOf = (url: string) => /^https?:\/\/([^/:]+)/.exec(url)?.[1] ?? '';

/** Accès aux sources pour les longues séries de demandes : un rythme par source, et l'attente qu'elle réclame. */
export function createPatientAccess({ fetchText, download, identified, factor = 1, signal }: Dependencies) {
  /** Moment à partir duquel chaque source peut être interrogée. */
  const free = new Map<string, number>();
  /** Demandes de suite restées sans réponse, et fin de la mise à l'écart. */
  const silences = new Map<string, { count: number; until: number }>();

  const wait = (milliseconds: number) =>
    new Promise<void>((resolve, reject) => {
      if (signal.aborted) return reject(new StoppedError());
      const stop = () => {
        clearTimeout(timer);
        reject(new StoppedError());
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', stop);
        resolve();
      }, milliseconds);
      signal.addEventListener('abort', stop);
    });

  /** Attend son tour auprès de cette source. */
  async function takeTurn(url: string) {
    const host = hostOf(url);
    const pace = PACES.find(([pattern]) => pattern.test(url));
    const now = Date.now();
    const start = Math.max(now, free.get(host) ?? 0);
    free.set(host, start + (pace ? pace[identified ? 2 : 1] : DEFAULT_PACE) * (pace?.[3] ? Math.max(1, factor) : factor));
    await wait(start - now);
    return host;
  }

  /** Une source en panne ne ralentit pas toutes les recherches suivantes. */
  async function getText(url: string, timeout?: number): Promise<string> {
    const host = hostOf(url);
    const silence = silences.get(host);
    if (silence && silence.until > Date.now()) throw new Error('Source en panne');
    try {
      const text = await insist(url, timeout);
      silences.delete(host);
      return text;
    } catch (cause) {
      if (!(cause instanceof StoppedError)) {
        // Un refus répété a déjà pris plusieurs minutes : inutile de le constater trois fois.
        const count = cause instanceof BusyError ? MAX_SILENCES : (silences.get(host)?.count ?? 0) + 1;
        silences.set(host, { count, until: count >= MAX_SILENCES ? Date.now() + DOWN_MS : 0 });
      }
      throw cause;
    }
  }

  async function insist(url: string, timeout?: number): Promise<string> {
    let refusals = 0;
    let networkRetried = false;
    for (;;) {
      const host = await takeTurn(url);
      try {
        return await fetchText(url, timeout);
      } catch (cause) {
        if (cause instanceof BusyError) {
          const pause = cause.retryAfterMs ?? WAITS_MS[refusals] ?? 0;
          if (refusals++ >= WAITS_MS.length || pause > MAX_WAIT_MS) throw cause;
          // Toutes les demandes à cette source attendent, pas seulement celle-ci.
          free.set(host, Math.max(free.get(host) ?? 0, Date.now() + pause));
        } else {
          if (networkRetried) throw cause;
          networkRetried = true;
          await wait(NETWORK_RETRY_MS);
        }
      }
    }
  }

  return {
    getText,
    download: async (url: string) => {
      await takeTurn(url);
      return download(url);
    },
  };
}
