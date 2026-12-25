import type { CatalogService } from '@/features/catalog/services/catalogService';
import { StoppedError } from '@/services/lookup/sourceError';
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
  catalog: Pick<CatalogService, 'get' | 'fillMissing' | 'addCover' | 'listSeries' | 'seriesOf' | 'setSeriesFacts' | 'addSeriesPicture'>;
  /** Accès aux sources, que `signal` interrompt. */
  openSources: (signal: AbortSignal) => Sources;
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

export type Updater = ReturnType<typeof createUpdater>;

/**
 * Mises à jour en tâche de fond : elles continuent quand on change d'écran, s'interrompent avec l'application et
 * reprennent à sa réouverture. Une œuvre ou une série à la fois, pour ménager les sources.
 */
export function createUpdater({ catalog, openSources, storage, activity, newId }: Dependencies) {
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
    return job.kind === 'series' && job.ofBooks ? catalog.seriesOf(job.ofBooks) : (await catalog.listSeries()).map(({ id }) => id);
  }

  async function run() {
    controller = new AbortController();
    const { signal: stop } = controller;
    set({ status: 'running', error: null });
    try {
      const sources = openSources(stop);
      while (queue[0]) {
        const job = queue[0];
        const ids = await resolveIds(job);
        if (stop.aborted) return;
        if (!job.ids) {
          queue = [{ ...job, ids } as UpdateJob, ...queue.slice(1)];
          await saveQueue(queue);
        }
        setPhase(job.id, () => ({ total: ids.length }));
        const series = job.kind === 'series' ? new Map((await catalog.listSeries()).map((each) => [each.id, each])) : null;
        let failures = 0;
        while (index < ids.length) {
          const id = ids[index]!;
          const update = async () => {
            if (!series) return updateBook(id, catalog, sources);
            const summary = series.get(id);
            return summary ? updateOneSeries(summary, catalog, sources) : null;
          };
          let report: UpdateReport | null;
          let failed = false;
          const leaves = activity.leaves();
          try {
            report = await update();
          } catch (cause) {
            if (cause instanceof StoppedError) return;
            failed = true;
            const title = series ? series.get(id)?.name : (await catalog.get(id).catch(() => null))?.title;
            report = { id, title: title ?? '', outcome: 'retry', text: `Échec : ${errorMessage(cause)}` };
          }
          if (stop.aborted) return;
          if (report?.outcome === 'retry' && leaves !== activity.leaves()) {
            // Android a pu couper la connexion pendant l'absence : cet essai ne compte pas.
            await activity.whenActive();
            if (stop.aborted) return;
            continue;
          }
          failures = failed ? failures + 1 : 0;
          if (failures >= MAX_FAILURES) {
            // Les derniers échecs seront refaits.
            const undone = failures - 1;
            index -= undone;
            setPhase(job.id, ({ done, reports }) => ({ done: done - undone, reports: reports.slice(0, reports.length - undone) }));
            await storage.saveCursor({ job: job.id, index }).catch(() => undefined);
            if (!stop.aborted) set({ status: 'waiting', error: report!.text });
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
      if (!stop.aborted) set({ status: 'stopped', error: errorMessage(cause) });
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
