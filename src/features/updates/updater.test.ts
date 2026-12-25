import type { FoundParts } from '@/services/lookup/bookLookup';
import type { SeriesFacts } from '@/services/lookup/seriesLookup';
import { StoppedError } from '@/services/lookup/sourceError';
import type { UpdateJob } from '@/types/update';

import { book, MES_BD, setupCatalog } from '../../../test/catalog';

import { updatesAfterImport } from './afterImport';
import { createUpdater, needsRetry } from './updater';

const NOTHING: FoundParts = { book: null, coverUri: null, incomplete: false };
const FACTS: SeriesFacts = { total: 12, atLeast: false, wikipediaUrl: null, pictureUri: null, incomplete: false };

async function setup() {
  const base = await setupCatalog();
  const saved: { queue: UpdateJob[] | null; cursor: { job: string; index: number } | null } = { queue: null, cursor: null };
  const app = { leaves: 0, active: Promise.resolve(), back: () => undefined as void };
  const findMissing = jest.fn(async (_isbn: string, _needsCover: boolean) => NOTHING);
  const findSeries = jest.fn(async (_name: string) => FACTS);
  let ids = 0;
  /** Chaque appel correspond à un lancement de l'application. */
  const launch = (parallel = 1, since: string | null = null) =>
    createUpdater({
      catalog: base.catalog,
      syncedSince: async () => since,
      openSources: async (signal) => {
        const guard = <A extends unknown[], R>(task: (...args: A) => Promise<R>) => async (...args: A) => {
          const result = await task(...args);
          if (signal.aborted) throw new StoppedError();
          return result;
        };
        return { parallel, findMissing: guard(findMissing), findSeries: guard(findSeries) };
      },
      storage: {
        loadQueue: async () => saved.queue, loadCursor: async () => saved.cursor,
        saveQueue: async (queue) => void (saved.queue = queue), saveCursor: async (cursor) => void (saved.cursor = cursor),
      },
      activity: { leaves: () => app.leaves, whenActive: () => app.active, onReturn: (listener) => void (app.back = listener) },
      newId: () => `m${++ids}`,
    });
  const add = (count: number, series: string | null = null) =>
    base.catalog.addAll(
      MES_BD,
      Array.from({ length: count }, (_, i) => {
        const { collectionId: _collection, ...work } = book({ title: `T${i}`, isbn: `978${String(i).padStart(10, '0')}`, series, volume: series ? i + 1 : null });
        return { ...work, rating: null };
      }),
    );
  return { ...base, saved, app, findMissing, findSeries, launch, add };
}
type Launched = ReturnType<Awaited<ReturnType<typeof setup>>['launch']>;
const until = async (updater: Launched, status: string) => {
  while (updater.getState().status !== status) await new Promise((resolve) => setTimeout(resolve, 1));
  return updater.getState();
};

it('complète les œuvres importées, puis leurs séries, y compris celles trouvées en route', async () => {
  const { catalog, add, launch, findMissing, findSeries, saved } = await setup();
  await catalog.create(book({ title: 'Déjà là', series: 'Ailleurs', volume: 1 }), null);
  const ids = await add(3);
  findMissing.mockResolvedValue({ book: { title: 'x', series: 'Blacksad', volume: 2, authors: [], publisher: null, year: null, summary: 'Texte' }, coverUri: null, incomplete: false });
  const updater = launch();
  updater.start(await updatesAfterImport(ids, async () => null));
  const { phases } = await until(updater, 'done');
  expect(phases.map(({ kind, done, total }) => [kind, done, total])).toEqual([['books', 3, 3], ['series', 1, 1]]);
  expect(findSeries.mock.calls.map(([name]) => name)).toEqual(['Blacksad']);
  expect((await catalog.listSeries(MES_BD)).find(({ name }) => name === 'Blacksad')).toMatchObject({ total: 12, volumes: [2] });
  expect(saved.queue).toEqual([]);
});

it('respecte les réglages après un import', async () => {
  const only = (off: string) => updatesAfterImport(['a'], (async (key: string) => key !== off) as never);
  expect(await only('updateBooksAfterImport')).toEqual([{ kind: 'series', ofBooks: ['a'] }]);
  expect(await only('updateSeriesAfterImport')).toEqual([{ kind: 'books', ids: ['a'] }]);
  expect(await updatesAfterImport([], async () => null)).toEqual([]);
});

it('s’arrête et reprend sans refaire ce qui est fait', async () => {
  const { add, launch, findMissing, saved } = await setup();
  const ids = await add(4);
  const updater = launch();
  findMissing.mockImplementation(async () => {
    if (findMissing.mock.calls.length === 2) updater.stop();
    return NOTHING;
  });
  updater.start([{ kind: 'books', ids }]);
  await until(updater, 'stopped');
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(updater.getState().phases[0]!.done).toBe(1);
  expect(saved.queue).toEqual([]);
  updater.resume();
  expect((await until(updater, 'done')).phases[0]).toMatchObject({ done: 4, total: 4 });
  expect(findMissing).toHaveBeenCalledTimes(5);
});

it('reprend où elle en était quand l’application a été fermée', async () => {
  const { add, launch, findMissing, saved } = await setup();
  const ids = await add(5);
  let release = () => undefined as void;
  findMissing.mockImplementation(async () => {
    if (findMissing.mock.calls.length === 3) await new Promise<void>((resolve) => (release = resolve));
    return NOTHING;
  });
  const closed = launch();
  closed.start([{ kind: 'books', ids }, { kind: 'series' }]);
  while (findMissing.mock.calls.length < 3) await new Promise((resolve) => setTimeout(resolve, 1));
  expect(saved.cursor!.index).toBe(2);
  const reopened = launch();
  await reopened.restore();
  const { phases } = await until(reopened, 'done');
  expect(phases[0]).toMatchObject({ done: 5, total: 5 });
  expect(phases[0]!.reports).toHaveLength(3);
  release();
});

it('attend le retour de la connexion et refait les échecs', async () => {
  const { add, launch, findMissing, app } = await setup();
  const ids = await add(6);
  findMissing.mockResolvedValueOnce(NOTHING).mockRejectedValue(new Error('réseau'));
  const updater = launch();
  updater.start([{ kind: 'books', ids }]);
  const { phases, error } = await until(updater, 'waiting');
  expect([phases[0]!.done, phases[0]!.reports.length, error]).toEqual([1, 1, 'Échec : réseau']);
  findMissing.mockResolvedValue(NOTHING);
  app.back();
  const state = await until(updater, 'done');
  expect(state.phases[0]).toMatchObject({ done: 6, total: 6 });
  expect(needsRetry(state)).toBe(0);
});

it('refait un essai coupé par une sortie de l’application', async () => {
  const { add, launch, findMissing, app } = await setup();
  const ids = await add(1);
  findMissing.mockImplementationOnce(async () => {
    app.leaves++;
    throw new Error('coupé');
  });
  const updater = launch();
  updater.start([{ kind: 'books', ids }]);
  const state = await until(updater, 'done');
  expect([needsRetry(state), findMissing.mock.calls.length]).toEqual([0, 2]);
});

it('relance seulement ce qui est resté sans réponse, et met en file une seconde demande', async () => {
  const { add, launch, findMissing, findSeries } = await setup();
  const ids = await add(3, 'Thorgal');
  findMissing.mockResolvedValueOnce({ ...NOTHING, incomplete: true });
  const updater = launch();
  updater.start([{ kind: 'books', ids }]);
  updater.start([{ kind: 'series' }]);
  const first = await until(updater, 'done');
  expect(first.phases.map(({ kind }) => kind)).toEqual(['books', 'series']);
  expect(findSeries).toHaveBeenCalledTimes(1);
  expect(needsRetry(first)).toBe(1);
  updater.retry();
  const second = await until(updater, 'done');
  expect(second.phases.map(({ total }) => total)).toEqual([1]);
  expect(findMissing).toHaveBeenCalledTimes(4);
});

it('traite plusieurs œuvres à la fois, compte dans l’ordre et avance pendant qu’une source traîne', async () => {
  const { add, launch, findMissing } = await setup();
  const ids = await add(8);
  let active = 0;
  let most = 0;
  let release = () => undefined as void;
  findMissing.mockImplementation(async () => {
    most = Math.max(most, ++active);
    if (findMissing.mock.calls.length === 1) await new Promise<void>((resolve) => (release = resolve));
    else await new Promise((resolve) => setTimeout(resolve, 1));
    active--;
    return NOTHING;
  });
  const updater = launch(3);
  updater.start([{ kind: 'books', ids }]);
  while (findMissing.mock.calls.length < 8) await new Promise((resolve) => setTimeout(resolve, 1));
  expect(updater.getState().phases[0]!.done).toBe(0);
  release();
  const { phases } = await until(updater, 'done');
  expect(most).toBe(3);
  expect(phases[0]!.reports.map(({ id }) => id)).toEqual(ids);
  expect(findMissing).toHaveBeenCalledTimes(8);
});

it('à plusieurs à la fois, perd la connexion puis reprend sans rien sauter', async () => {
  const { add, launch, findMissing, app } = await setup();
  const ids = await add(12);
  findMissing.mockResolvedValueOnce(NOTHING).mockRejectedValue(new Error('réseau'));
  const updater = launch(3);
  updater.start([{ kind: 'books', ids }]);
  expect((await until(updater, 'waiting')).phases[0]!.done).toBe(1);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const calls = findMissing.mock.calls.length;
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(findMissing).toHaveBeenCalledTimes(calls); // plus rien n'est demandé en attendant
  findMissing.mockResolvedValue(NOTHING);
  app.back();
  const { phases } = await until(updater, 'done');
  expect(phases[0]!.reports.map(({ id }) => id)).toEqual(ids);
});

it('retient la date de synchronisation, ou KO, et laisse de côté ce qui est récent', async () => {
  const { catalog, add, launch, findMissing, findSeries } = await setup();
  const ids = await add(2, 'Thorgal');
  findMissing.mockResolvedValueOnce({ ...NOTHING, incomplete: true });
  const old = '2000-01-01T00:00:00.000Z';
  const updater = launch(1, old);
  updater.start([{ kind: 'books', ids }, { kind: 'series' }]);
  await until(updater, 'done');
  expect(await catalog.get(ids[0]!)).toMatchObject({ lastSyncedAt: null, syncFailed: true });
  expect(await catalog.get(ids[1]!)).toMatchObject({ lastSyncedAt: expect.stringMatching(/^2026-/), syncFailed: false });
  const due = async (since: string | null) => (await catalog.listIncomplete(since)).map(({ id }) => id);
  expect(await due(old)).toEqual([ids[0]]); // KO : toujours refaite
  expect(await due(null)).toEqual(ids);
  expect(await due('2099-01-01T00:00:00.000Z')).toEqual(ids);
  updater.start([{ kind: 'series' }]);
  expect((await until(updater, 'done')).phases[0]).toMatchObject({ total: 0 });
  expect(findSeries).toHaveBeenCalledTimes(1);
  // Un autre ISBN, c'est une autre recherche.
  await catalog.update(ids[1]!, { ...(await catalog.get(ids[1]!))!, isbn: '9782205059250' }, { kind: 'keep' });
  expect(await catalog.get(ids[1]!)).toMatchObject({ lastSyncedAt: null, syncFailed: false });
});
