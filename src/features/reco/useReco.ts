import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Share } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import type { Recommendation, SavedReco } from '@/types/reco';
import { errorMessage } from '@/utils/errors';

import { createOwnedCheck, parseAnswer } from './answer';
import { checkProposal } from './checkProposal';
import { buildRequest } from './request';

const EMPTY: SavedReco = { pitch: '', recommendations: [], removed: 0 };
/** Plus qu'aucune collection réelle : tout est lu en une fois. */
const EVERYTHING = 100_000;
/** Les catalogues sont publics et lents : pas plus de deux recherches à la fois. */
const PARALLEL = 2;

const isPending = ({ check }: Recommendation) => check === null;
const isUnreachable = ({ check }: Recommendation) => check?.kind === 'unreachable';

/** Demande à l'IA, réponse collée et vérification dans les catalogues, pour une collection. */
export function useReco(collectionId: string) {
  const { catalog, settings, textSearch } = useContainer();
  const [reco, setReco] = useState<SavedReco | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Dernier état, lu par les vérifications en cours ; null une fois l'écran quitté. */
  const latest = useRef<SavedReco | null>(null);

  const save = useCallback(
    (next: SavedReco) => {
      latest.current = next;
      setReco(next);
      // Simple confort si Android ferme l'application : un échec d'écriture ne gêne pas l'écran.
      settings.set(`reco:${collectionId}`, next).catch(() => undefined);
    },
    [settings, collectionId],
  );

  const verify = useCallback(async () => {
    const queue = (latest.current?.recommendations ?? []).filter(isPending);
    const isCurrent = (item: Recommendation) => latest.current?.recommendations.includes(item) ?? false;
    const work = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        // Une autre réponse a pu être collée, ou l'écran quitté.
        if (!isCurrent(item)) continue;
        const check = await checkProposal(textSearch, item);
        if (!latest.current || !isCurrent(item)) continue;
        const recommendations = latest.current.recommendations.map((other) => (other === item ? { ...other, check } : other));
        save({ ...latest.current, recommendations });
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
  }, [save, textSearch]);

  useEffect(() => {
    let active = true;
    const start = (saved: SavedReco | null) => {
      if (!active) return;
      latest.current = saved ?? EMPTY;
      setReco(latest.current);
      void verify();
    };
    settings.get(`reco:${collectionId}`).then(start, () => start(null));
    return () => {
      active = false;
      latest.current = null;
    };
  }, [settings, collectionId, verify]);

  const works = () =>
    catalog.list({ collectionId, search: '', sort: 'TITLE', reversed: false, collapsed: false }, 0, EVERYTHING);
  const attempt = async (task: () => Promise<void>) => {
    setError(null);
    // Ouvert, le clavier cacherait les propositions.
    Keyboard.dismiss();
    try {
      await task();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return {
    reco,
    error,
    setPitch: (pitch: string) => {
      // Enregistrée au partage seulement, pas à chaque lettre.
      latest.current = { ...(latest.current ?? EMPTY), pitch };
      setReco(latest.current);
    },
    ask: () =>
      attempt(async () => {
        const current = latest.current ?? EMPTY;
        save(current);
        await Share.share({ message: buildRequest(current.pitch, await works()) });
      }),
    paste: () =>
      attempt(async () => {
        const proposals = parseAnswer(await Clipboard.getStringAsync());
        if (!proposals.length) {
          throw new Error('Aucune proposition dans le texte copié. Dans votre IA, copiez toute la réponse, puis réessayez.');
        }
        const isOwned = createOwnedCheck(await works());
        const kept = proposals.filter((proposal) => !isOwned(proposal));
        save({
          ...(latest.current ?? EMPTY),
          recommendations: kept.map((proposal) => ({ ...proposal, check: null })),
          removed: proposals.length - kept.length,
        });
        void verify();
      }),
    canRetry: reco?.recommendations.some(isUnreachable) ?? false,
    retry: () => {
      const current = latest.current ?? EMPTY;
      save({ ...current, recommendations: current.recommendations.map((item) => (isUnreachable(item) ? { ...item, check: null } : item)) });
      void verify();
    },
  };
}
