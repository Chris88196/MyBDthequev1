import { seriesKey } from '@/services/lookup/seriesName';
import type { CollectionItem } from '@/types/catalog';
import type { Proposal } from '@/types/reco';
import { normalizeText } from '@/utils/text';

/** Le texte vient du presse-papiers : il peut être n'importe quoi. */
const MAX_PROPOSALS = 20;
const MAX_LENGTH = 400;

/** Lit les lignes « Titre | Série | Auteurs | Raison », même en tableau ou en liste ; le reste est ignoré. */
export function parseAnswer(text: string): Proposal[] {
  const proposals = new Map<string, Proposal>();
  for (const line of text.split(/\r?\n/)) {
    const parts = line
      .replace(/^\s*\|/, '')
      .replace(/\|\s*$/, '')
      .split('|')
      .map((part) => part.replace(/[*_`]{1,3}/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH));
    if (parts.length < 4) continue;
    const title = parts[0]!.replace(/^(?:[-•–]|\d{1,2}[.)])\s+/, '');
    // En-tête de la consigne ou d'un tableau, et ligne de tirets qui le suit.
    if (!/[\p{L}\p{N}]/u.test(title) || normalizeText(title) === 'titre') continue;
    const [, series, authors] = parts as [string, string, string];
    const proposal = {
      title,
      series: /[\p{L}\p{N}]/u.test(series) && !/^(?:aucune|sans|non)$/i.test(series) ? series : null,
      authors: authors.split(/,|;| et | & /).map((name) => name.trim()).filter((name) => /\p{L}/u.test(name)),
      reason: parts.slice(3).join(' '),
    };
    const key = seriesKey(title);
    if (!proposals.has(key)) proposals.set(key, proposal);
  }
  return [...proposals.values()].slice(0, MAX_PROPOSALS);
}

/** Vrai si la collection contient déjà l'œuvre, ou un tome de sa série. */
export function createOwnedCheck(works: Pick<CollectionItem, 'title' | 'series' | 'authors'>[]) {
  const series = new Set(works.flatMap((work) => (work.series ? [seriesKey(work.series)] : [])));
  const titles = new Map<string, string[]>();
  for (const { title, authors } of works) {
    const key = seriesKey(title);
    titles.set(key, [...(titles.get(key) ?? []), normalizeText(authors ?? '')]);
  }
  return ({ title, series: name, authors }: Proposal) => {
    if (name && series.has(seriesKey(name))) return true;
    // Un roman et son adaptation portent le même titre : il faut aussi un auteur commun.
    return (titles.get(seriesKey(title)) ?? []).some(
      (known) => !known || !authors.length || authors.some((author) => known.includes(normalizeText(author))),
    );
  };
}
