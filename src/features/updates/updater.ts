import type { CatalogService } from '@/features/catalog/services/catalogService';
import { StoppedError } from '@/services/lookup/sourceError';
import type { SeriesSummary } from '@/types/catalog';
import type { UpdateJob } from '@/types/update';
import { createChangeSignal } from '@/utils/changeSignal';
import { errorMessage } from '@/utils/errors';

import { updateBook, updateOneSeries, type Sources, type UpdateReport } from './updateItem';

export interface UpdatePhase {
  id: string;
  kind: UpdateJob['kind'];
  /** null tant que la liste n'est pas établie. */
  total: number | null;
  done: number;
  /** Résultats depuis l'ouverture de l'application. */
  reports: UpdateReport[];
}

export interface UpdateState {
  /** `waiting` : la connexion manque ; reprise au retour dans l'application. */
  status: 'idle' | 'running' | 'stopped' | 'waiting' | 'done';
  phases: UpdatePhase[];
  error: string | null;
}

/** Une demande de mise à jour, sans son identifiant. */
export type UpdateRequest = UpdateJob extends infer J ? (J extends UpdateJob ? Omit<J, 'id'> : never) : never;

interface Dependencies {
  catalog: Pick<CatalogService, 'get' | 'fillMissing' | 'addCover' | 'listSeries' | 'seriesOf' | 'setSeriesFacts' | 'addSeriesPicture' | 'seriesSyncedSince' | 'setSynced'>;
  /** Accès aux sources, que `signal` interrompt. */
  openSources: (signal: AbortSignal) => Promise<Sources & { parallel: number }>;
  /** Une série synchronisée depuis cette date n'est pas refaite ; null : toutes le sont. */
  syncedSince: () => Promise<string | null>;
  storage: {
    loadQueue: () => Promise<UpdateJob[] | null>;
    saveQueue: (queue: UpdateJob[]) => Promise<void>;
    loadCursor: () => Promise<{ job: string; index: number } | null>;
    saveCursor: (cursor: { job: string; index: number }) => Promise<void>;
  };
  activity: {
    /** Nombre de fois où l'application a quitté l'écran. */
    leaves: () => number;
    whenActive: () => Promise<void>;
    onReturn: (listener: () => void) => void;
  };
  newId: () => string;
}

/** Échecs de suite qui signalent une connexion perdue plutôt qu'une source en panne. */
const MAX_FAILURES = 4;
/** Avance permise sur une œuvre lente, en multiple du nombre traité à la fois. */
const MAX_AHEAD = 4;

export type Updater = ReturnType<typeof createUpdater>;

/**
 * Mises à jour en tâche de fond : elles continuent quand on change d'écran, s'interrompent avec l'application et
 * reprennent à sa réouverture. Quelques œuvres ou séries à la fois, selon le rythme choisi, pour ménager les sources.
 */
export function createUpdater({ catalog, openSources, syncedSince, storage, activity, newId }: Dependencies) {
  const signal = createChangeSignal();
  let state: UpdateState = { status: 'idle', phases: [], error: null };
  let queue: UpdateJob[] = [];
  /** Position dans la première mise à jour de la file. */
  let index = 0;
  let controller = new AbortController();

  const set = (change: Partial<UpdateState>) => {
    state = { ...state, ...change };
    signal.emit();
  };
  const setPhase = (id: string, change: (phase: UpdatePhase) => Partial<UpdatePhase>) =>
    set({ phases: state.phases.map((phase) => (phase.id === id ? { ...phase, ...change(phase) } : phase)) });
  // Ne sert qu'à reprendre après une fermeture : un échec d'écriture ne doit pas arrêter la mise à jour.
  const saveQueue = (jobs: UpdateJob[]) => storage.saveQueue(jobs).catch(() => undefined);
  const toPhase = (job: UpdateJob, done = 0): UpdatePhase => ({ id: job.id, kind: job.kind, total: job.ids?.length ?? null, done, reports: [] });

  /** Fixe la liste des séries : son ordre ne doit plus changer, la position en dépend. */
  async function resolveIds(job: UpdateJob): Promise<string[]> {
    if (job.ids) return job.ids;
    const ids = job.kind === 'series' && job.ofBooks ? await catalog.seriesOf(job.ofBooks) : (await catalog.listSeries()).map(({ id }) => id);
    const since = await syncedSince();
    const recent = new Set(since ? await catalog.seriesSyncedSince(since) : []);
    return ids.filter((id) => !recent.has(id));
  }

  /**
   * Met à jour une œuvre ou une série et retient sa date. `report` est null si elle a été supprimée ; renvoie null si
   * la mise à jour a été arrêtée.
   */
  async function attempt(
    kind: UpdateJob['kind'], id: string, series: Map<string, SeriesSummary>, sources: Sources, stop: AbortSignal,
  ): Promise<{ report: UpdateReport | null; failed: boolean } | null> {
    for (;;) {
      const leaves = activity.leaves();
      let report: UpdateReport | null;
      let failed = false;
      try {
        const summary = series.get(id);
        if (kind === 'books') report = await updateBook(id, catalog, sources);
        else report = summary ? await updateOneSeries(summary, catalog, sources) : null;
      } catch (cause) {
        if (cause instanceof StoppedError) return null;
        failed = true;
        const title = kind === 'series' ? series.get(id)?.name : (await catalog.get(id).catch(() => null))?.title;
        report = { id, title: title ?? '', outcome: 'retry', text: `Échec : ${errorMessage(cause)}` };
      }
      if (stop.aborted) return null;
      if (report?.outcome === 'retry' && leaves !== activity.leaves()) {
        // Android a pu couper la connexion pendant l'absence : cet essai ne compte pas.
        await activity.whenActive();
        if (stop.aborted) return null;
        continue;
      }
      // Sans cette date, l'œuvre serait seulement refaite plus tôt.
      if (report) await catalog.setSynced(kind, id, report.outcome !== 'retry').catch(() => undefined);
      return { report, failed };
    }
  }

  async function run() {
    const own = new AbortController();
    controller = own;
    const { signal: stop } = own;
    set({ status: 'running', error: null });
    try {
      const sources = await openSources(stop);
      while (queue[0]) {
        if (stop.aborted) return;
        const job = queue[0];
        const ids = await resolveIds(job);
        if (stop.aborted) return;
        if (!job.ids) {
          queue = [{ ...job, ids } as UpdateJob, ...queue.slice(1)];
          await saveQueue(queue);
          if (stop.aborted) return;
        }
        setPhase(job.id, () => ({ total: ids.length }));
        const series = new Map(job.kind === 'series' ? (await catalog.listSeries()).map((each) => [each.id, each]) : []);
        if (stop.aborted) return;

        // Les résultats arrivent dans le désordre mais sont comptés dans l'ordre : la position suffit pour reprendre.
        const results = new Map<number, ReturnType<typeof attempt>>();
        let next = index;
        let active = 0;
        const fill = () => {
          while (!stop.aborted && active < sources.parallel && next < ids.length && next < index + sources.parallel * MAX_AHEAD) {
            active++;
            const result = attempt(job.kind, ids[next]!, series, sources, stop);
            results.set(next++, result);
            const free = () => {
              active--;
              fill();
            };
            result.then(free, free);
          }
        };
        let failures = 0;
        while (index < ids.length) {
          fill();
          const result = await results.get(index)!;
          if (!result || stop.aborted) return;
          results.delete(index);
          const { report, failed } = result;
          failures = failed ? failures + 1 : 0;
          if (failures >= MAX_FAILURES) {
            // Les derniers échecs seront refaits.
            const undone = failures - 1;
            index -= undone;
            // Les essais en cours sont abandonnés : ils seront refaits aussi.
            own.abort();
            setPhase(job.id, ({ done, reports }) => ({ done: done - undone, reports: reports.slice(0, reports.length - undone) }));
            set({ status: 'waiting', error: report!.text });
            await storage.saveCursor({ job: job.id, index }).catch(() => undefined);
            return;
          }
          index++;
          setPhase(job.id, ({ done, reports }) => ({ done: done + 1, reports: report ? [...reports, report] : reports }));
          await storage.saveCursor({ job: job.id, index }).catch(() => undefined);
          if (stop.aborted) return;
        }
        queue = queue.slice(1);
        index = 0;
        await saveQueue(queue);
        if (stop.aborted) return;
      }
      set({ status: 'done' });
    } catch (cause) {
      if (!stop.aborted) {
        own.abort();
        set({ status: 'stopped', error: errorMessage(cause) });
      }
    }
  }

  const resume = () => {
    if (state.status === 'running' || !queue.length) return;
    void saveQueue(queue);
    void run();
  };
  activity.onReturn(() => {
    if (state.status === 'waiting') resume();
  });

  /** Ajoute des mises à jour à la suite de celles en cours, ou les commence. */
  const start = (requests: UpdateRequest[]) => {
    if (!requests.length) return;
    const jobs = requests.map((request) => ({ ...request, id: newId() }) as UpdateJob);
    const busy = state.status === 'running' || state.status === 'waiting';
    if (!busy) index = 0;
    queue = busy ? [...queue, ...jobs] : jobs;
    set({ phases: [...(busy ? state.phases : []), ...jobs.map((job) => toPhase(job))] });
    if (state.status === 'running') void saveQueue(queue);
    else resume();
  };

  return {
    getState: () => state,
    subscribe: signal.subscribe,
    start,
    resume,
    /** Ce qui reste peut être repris tant que l'application n'est pas fermée. */
    stop() {
      controller.abort();
      set({ status: 'stopped', error: null });
      void saveQueue([]);
    },
    /** Relance ce qu'une source a laissé sans réponse. */
    retry() {
      const missed = state.phases.flatMap(({ kind, reports }): UpdateRequest[] => {
        const ids = reports.filter(({ outcome }) => outcome === 'retry').map(({ id }) => id);
        return ids.length ? [{ kind, ids }] : [];
      });
      start(missed);
    },
    /** À l'ouverture de l'application : reprend ce qui était en cours. */
    async restore() {
      const saved = await storage.loadQueue();
      if (!saved?.length || state.status !== 'idle') return;
      const cursor = await storage.loadCursor();
      if (state.status !== 'idle') return;
      queue = saved;
      index = cursor?.job === saved[0]!.id ? cursor.index : 0;
      set({ phases: saved.map((job, position) => toPhase(job, position ? 0 : index)) });
      resume();
    },
  };
}

export const needsRetry = ({ phases }: UpdateState) =>
  phases.reduce((sum, { reports }) => sum + reports.filter(({ outcome }) => outcome === 'retry').length, 0);
