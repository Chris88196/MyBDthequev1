import { createPatientAccess } from './patient';
import { BusyError, parseRetryAfter, StoppedError } from './sourceError';

const WIKI = 'https://fr.wikipedia.org/w/api.php?q=';
const start = new Date('2026-12-25T00:00:00Z').getTime();
beforeEach(() => jest.useFakeTimers({ now: start }));
afterEach(() => jest.useRealTimers());

function setup(answer: (url: string, call: number) => string | Error, identified = false, factor = 1) {
  const controller = new AbortController();
  /** Secondes écoulées à chaque demande. */
  const times: number[] = [];
  const access = createPatientAccess({
    fetchText: async (url) => {
      times.push((Date.now() - start) / 1000);
      const body = answer(url, times.length);
      if (body instanceof Error) throw body;
      return body;
    },
    download: async (url) => url, identified, factor, signal: controller.signal,
  });
  return { ...access, controller, times };
}

it('espace les demandes à une même source, moins avec une adresse de contact', async () => {
  for (const [identified, expected] of [[false, [0, 3, 6]], [true, [0, 0.7, 1.4]]] as const) {
    jest.setSystemTime(start);
    const { getText, times } = setup(() => 'ok', identified);
    const all = Promise.all([1, 2, 3].map((n) => getText(WIKI + n)));
    await jest.advanceTimersByTimeAsync(10_000);
    await all;
    expect(times).toEqual(expected);
  }
});

it('attend le délai demandé par la source, pour toutes ses demandes', async () => {
  const { getText, times } = setup((_url, call) => (call === 1 ? new BusyError(429, 25_000) : 'ok'));
  const first = getText(WIKI + 1);
  await jest.advanceTimersByTimeAsync(5_000);
  const second = getText(WIKI + 2);
  await jest.advanceTimersByTimeAsync(60_000);
  expect(await Promise.all([first, second])).toEqual(['ok', 'ok']);
  expect(times.slice(1).every((time) => time >= 25)).toBe(true);
});

it('renonce après plusieurs refus, ou si l’attente demandée est trop longue', async () => {
  const stubborn = setup(() => new BusyError(503, null));
  const refused = expect(stubborn.getText(WIKI)).rejects.toThrow('503');
  await jest.advanceTimersByTimeAsync(10 * 60_000);
  await refused;
  expect(stubborn.times).toHaveLength(5);
  const long = setup(() => new BusyError(429, 3_600_000));
  await Promise.all([expect(long.getText(WIKI)).rejects.toThrow('429'), jest.advanceTimersByTimeAsync(1000)]);
});

it('ne réessaie qu’une fois sans connexion, et s’arrête pendant une attente', async () => {
  const offline = setup(() => new Error('réseau'));
  await Promise.all([expect(offline.getText('https://a.fr/x')).rejects.toThrow('réseau'), jest.advanceTimersByTimeAsync(5000)]);
  expect(offline.times).toHaveLength(2);
  const busy = setup(() => new BusyError(429, 60_000));
  const stopped = expect(busy.getText(WIKI)).rejects.toBeInstanceOf(StoppedError);
  await jest.advanceTimersByTimeAsync(5000);
  busy.controller.abort();
  await stopped;
});

it('laisse de côté une source en panne, puis la réessaie', async () => {
  let down = true;
  const { getText, times } = setup(() => (down ? new Error('réseau') : 'ok'));
  const ask = async () => {
    const answer = getText('https://a.fr/x').catch((cause: Error) => cause.message);
    await jest.advanceTimersByTimeAsync(2000);
    return answer;
  };
  expect([await ask(), await ask(), await ask(), await ask()]).toEqual(['réseau', 'réseau', 'réseau', 'Source en panne']);
  expect(times).toHaveLength(6);
  down = false;
  await jest.advanceTimersByTimeAsync(5 * 60_000);
  expect([await ask(), await ask()]).toEqual(['ok', 'ok']);
});

it('lit le délai en secondes ou en date', () => {
  expect(parseRetryAfter('25', start)).toBe(25_000);
  expect(parseRetryAfter('Fri, 25 Dec 2026 00:00:10 GMT', start)).toBe(10_000);
  expect([null, '', 'bientôt'].map((value) => parseRetryAfter(value, start))).toEqual([null, null, null]);
});

it('suit le rythme choisi, sans dépasser les limites connues des sources', async () => {
  for (const [url, factor, expected] of [
    [WIKI, 0.5, [0, 3]], [WIKI, 2, [0, 6]], ['https://catalogue.bnf.fr/api?q=', 0.5, [0, 0.15]], ['https://openlibrary.org/api?q=', 0.5, [0, 0.5]],
  ] as const) {
    jest.setSystemTime(start);
    const { getText, times } = setup(() => 'ok', false, factor);
    const all = Promise.all([1, 2].map((n) => getText(url + n)));
    await jest.advanceTimersByTimeAsync(10_000);
    await all;
    expect(times).toEqual(expected);
  }
});
