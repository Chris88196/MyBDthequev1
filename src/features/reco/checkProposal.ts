import { searchWords, type SearchResult, type TextSearch } from '@/services/lookup/textSearch';
import type { Proposal, ProposalCheck } from '@/types/reco';

/** « Parker, tome 1 : Le Chasseur » ou « Fatale T01 » : nom de la série, puis titre du tome. */
const NUMBERED = /^(.+?)[\s,(:–-]+(?:tome|volume|vol\.?|t\.?)\s*0*(\d{1,3})\)?(?:\s*[:.,–-]\s*(.*))?$/i;

/** Mots utiles, dans un ordre fixe : « Le Mystère de la rue » et « Mystère rue » sont le même titre. */
const wordKey = (text: string) => searchWords(text.replace(/\([^)]*\)/g, ' ')).sort().join(' ');
const surname = (author: string) => searchWords(author).at(-1) ?? '';

/** Cherche l'œuvre proposée dans les catalogues ; pour une série, son premier tome. */
export async function checkProposal(search: TextSearch, { title, series, authors }: Proposal): Promise<ProposalCheck> {
  const parts = NUMBERED.exec(title);
  const name = series ?? parts?.[1] ?? null;
  const own = parts ? parts[3] || parts[1]! : title;
  // « Fatale : La Mort aux trousses » : le catalogue ne donne souvent que la seconde partie.
  const titles = new Set([own, ...(name ? own.split(/\s+:\s+/) : [])].map(wordKey));
  const names = authors.map(surname).filter(Boolean);
  const queries = new Set([
    // Les deux auteurs d'abord : ils distinguent une bande dessinée du roman qu'elle adapte.
    `${own} ${names.slice(0, 2).join(' ')}`,
    `${own} ${names[0] ?? ''}`,
    ...(name ? [`${name} ${names[0] ?? ''}`] : []),
    ...(names[1] ? [`${own} ${names[1]}`] : []),
  ]);

  const isSeries = (book: SearchResult) =>
    name !== null && [book.series, book.title].some((text) => text !== null && wordKey(NUMBERED.exec(text)?.[1] ?? text) === wordKey(name));
  const isFirst = (book: SearchResult) => {
    const volume = volumeOf(book);
    if (name === null) return titles.has(wordKey(withoutVolume(book.title)));
    if (volume !== null) return volume === 1 && (isSeries(book) || titles.has(wordKey(book.title)));
    return titles.has(wordKey(withoutVolume(book.title)));
  };

  let other = false;
  let silent = false;
  for (const query of queries) {
    const answer = await search(query, { limit: 30, editions: 'all', frenchOnly: true }).catch(() => null);
    silent ||= !answer || answer.incomplete;
    const results = answer?.results ?? [];
    const exact = results.filter(isFirst);
    if (exact.length) {
      // Une adaptation ajoute des auteurs que la proposition ne cite pas.
      const strangers = (book: SearchResult) => book.authors.filter((author) => !names.includes(surname(author))).length;
      const [book] = [...exact].sort((a, b) => strangers(a) - strangers(b) || (b.year ?? 0) - (a.year ?? 0));
      return { kind: 'found', book: { ...book!, isbns: [...new Set(exact.flatMap(({ isbns }) => isbns))] } };
    }
    other ||= results.some(isSeries);
  }
  return { kind: other ? 'other' : silent ? 'unreachable' : 'none' };
}

const withoutVolume = (text: string) => {
  const parts = NUMBERED.exec(text);
  return parts ? parts[3] || parts[1]! : text;
};
/** Certaines notices n'écrivent le numéro que dans le titre. */
const volumeOf = ({ title, volume }: SearchResult) => volume ?? (Number(NUMBERED.exec(title)?.[2]) || null);
