import { normalizeText } from '@/utils/text';

import { bnfSearchUrl, parseBnfSearch } from './bnf';
import { googleSearchUrl, parseGoogleSearch } from './googleBooks';
import { openLibrarySearchUrl, parseOpenLibrarySearch } from './openLibrary';
import { seriesKey } from './seriesName';
import type { Candidate } from './types';

export interface TextSearchOptions {
  limit: number;
  /** `all` : une ligne par ISBN. `latest` : une ligne par album, avec son édition la plus récente. */
  editions: 'all' | 'latest';
  frenchOnly: boolean;
}

export interface SearchResult extends Omit<Candidate, 'searchable'> {
  /** ISBN de toutes les éditions réunies sur cette ligne. */
  isbns: string[];
}

export interface TextSearchAnswer {
  results: SearchResult[];
  /** Une source n'a pas répondu : la liste est peut-être incomplète. */
  incomplete: boolean;
}

export type TextSearch = ReturnType<typeof createTextSearch>;

/** Mots trop courants pour chercher ; « tome 12 » se cherche par son numéro. */
const COMMON = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'et', 'un', 'une', 'a', 'au', 'aux', 'tome', 'volume', 'vol', 't']);

const wordsOf = (text: string) =>
  normalizeText(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((word) => word.replace(/^0+(?=\d)/, ''));

/** Mots utiles d'une recherche ; s'ils sont tous courants, ils sont tous gardés. */
export function searchWords(text: string): string[] {
  const words = [...new Set(wordsOf(text))];
  const useful = words.filter((word) => !COMMON.has(word));
  return useful.length ? useful : words;
}

/** Cherche des livres par titre, série, auteur et tome. Seuls les mots saisis et la langue sont envoyés. */
export function createTextSearch({ getText }: { getText: (url: string) => Promise<string> }) {
  return async function search(
    text: string,
    options: TextSearchOptions,
    /** Appelé dès qu'une première source a trouvé quelque chose. */
    onProgress: (results: SearchResult[]) => void = () => undefined,
  ): Promise<TextSearchAnswer> {
    const words = searchWords(text);
    if (!words.length) throw new Error('Tapez un titre ou un auteur.');
    const { frenchOnly } = options;
    /** Une liste par source, dans l'ordre de confiance. */
    const lists: Candidate[][] = [[], [], []];
    let failures = 0;
    let waiting = 2;
    const ask = async (rank: number, url: string, parse: (body: string) => Candidate[]) => {
      try {
        lists[rank] = parse(await getText(url));
      } catch {
        failures++;
      }
      waiting--;
      const results = rankCandidates(words, lists, options);
      if (waiting > 0 && results.length) onProgress(results);
    };
    await Promise.all([
      ask(0, bnfSearchUrl(words, frenchOnly), parseBnfSearch),
      ask(1, openLibrarySearchUrl(words.join(' '), frenchOnly), (body) => parseOpenLibrarySearch(JSON.parse(body), frenchOnly)),
    ]);
    let results = rankCandidates(words, lists, options);
    if (!results.length) {
      await ask(2, googleSearchUrl(words.join(' '), frenchOnly), (body) => parseGoogleSearch(body, frenchOnly));
      results = rankCandidates(words, lists, options);
      if (failures === 3) throw new Error('Recherche impossible : vérifiez la connexion à internet, puis réessayez.');
    }
    return { results, incomplete: failures > 0 };
  };
}

/** Garde ce qui contient tous les mots, réunit les doublons et classe du plus proche au plus lointain. */
export function rankCandidates(words: string[], lists: Candidate[][], { limit, editions }: TextSearchOptions): SearchResult[] {
  const groups: { score: number; books: Candidate[] }[] = [];
  for (const list of lists) {
    list.forEach((book, position) => {
      const score = scoreOf(words, book, position);
      if (score === null) return;
      const group = groups.find(({ books }) =>
        books.some((other) => other.isbn === book.isbn || (editions === 'latest' && isSameAlbum(other, book))));
      if (group) {
        group.score = Math.max(group.score, score);
        group.books.push(book);
      } else groups.push({ score, books: [book] });
    });
  }
  return groups
    .sort((a, b) => b.score - a.score) // tri stable : à égalité, l'ordre des sources est gardé
    .slice(0, limit)
    .map(({ books }) => {
      const newest = books.reduce((best, book) => ((book.year ?? 0) > (best.year ?? 0) && book.isbn !== best.isbn ? book : best));
      const { searchable: _, ...shown } = newest;
      // Une autre source peut connaître la couverture de cette même édition.
      const coverUrls = books.filter(({ isbn }) => isbn === newest.isbn).flatMap((book) => book.coverUrls);
      return { ...shown, coverUrls: [...new Set(coverUrls)], isbns: [...new Set(books.map(({ isbn }) => isbn))] };
    });
}

/** Plus il reste de mots étrangers à la recherche dans le titre, plus le livre est loin. null : un mot manque. */
function scoreOf(words: string[], book: Candidate, position: number): number | null {
  const found = wordsOf(`${book.searchable} ${book.volume ?? ''}`);
  const matches = (word: string, among: string[]) =>
    among.some((other) => other === word || (word.length > 2 && !/^\d/.test(word) && other.startsWith(word)));
  if (!words.every((word) => matches(word, found))) return null;
  const title = [...new Set(wordsOf(`${book.series ?? ''} ${book.title} ${book.volume ?? ''}`))].filter((word) => !COMMON.has(word));
  const authors = wordsOf(book.authors.join(' '));
  // Cherché par auteur seul, un titre long n'est pas moins bon.
  const byAuthor = words.every((word) => matches(word, authors));
  const extra = byAuthor ? 0 : title.filter((word) => !words.some((wanted) => word.startsWith(wanted))).length;
  return (words.some((word) => matches(word, authors)) ? 3 : 0) + (authors.length ? 2 : 0) - Math.min(extra, 6) - position * 0.1;
}

function isSameAlbum(a: Candidate, b: Candidate): boolean {
  if (a.volume !== null && b.volume !== null) {
    return a.volume === b.volume && seriesKey(a.series ?? '') === seriesKey(b.series ?? '');
  }
  if (seriesKey(a.title) !== seriesKey(b.title)) return false;
  // Deux livres différents peuvent porter le même titre : il faut un nom d'auteur commun.
  const names = wordsOf(a.authors.join(' ')).filter((name) => name.length > 2);
  const others = wordsOf(b.authors.join(' '));
  return !names.length || !others.length || names.some((name) => others.includes(name));
}
