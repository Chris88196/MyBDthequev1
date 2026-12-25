/** Une source refuse de répondre pour l'instant : trop de demandes, ou panne de son côté. */
export class BusyError extends Error {
  constructor(
    status: number,
    /** Attente demandée par la source ; null si elle n'en donne pas. */
    readonly retryAfterMs: number | null,
  ) {
    super(`Réponse ${status}`);
  }
}

/** Arrêt demandé pendant une attente. */
export class StoppedError extends Error {}

/** « Retry-After » : un nombre de secondes ou une date. */
export function parseRetryAfter(value: string | null, now: number): number | null {
  if (!value) return null;
  const milliseconds = /^\d+$/.test(value.trim()) ? Number(value) * 1000 : Date.parse(value) - now;
  return Number.isFinite(milliseconds) ? Math.max(0, milliseconds) : null;
}
