import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { splitTitle } from './splitTitle';
import { createTextSearch, rankCandidates, searchWords } from './textSearch';
import type { Candidate } from './types';

/** Réponses réelles, enregistrées le 24 décembre 2026. */
const fixture = (name: string) => readFileSync(join(__dirname, '../../../test/fixtures', name), 'utf8');
const BNF = fixture('bnf-recherche-blacksad.xml');
const OPEN_LIBRARY = fixture('openlibrary-recherche-blacksad.json');
const GOOGLE = fixture('google-recherche-blacksad.xml');
const NO_BNF = fixture('bnf-introuvable.xml');
const options = { limit: 10, editions: 'all', frenchOnly: true } as const;

const setup = (bnf: string | null, openLibrary: string | null, google: string | null = null) => {
  const getText = jest.fn(async (url: string) => {
    const body = url.includes('bnf.fr') ? bnf : url.includes('openlibrary') ? openLibrary : google;
    if (body === null) throw new Error('panne');
    return body;
  });
  return { getText, search: createTextSearch({ getText }) };
};

it('garde les mots utiles, sans accents ni zéros inutiles', () => {
  expect(searchWords("L'Étranger, de Camus")).toEqual(['etranger', 'camus']);
  expect(searchWords('One Piece tome 012')).toEqual(['one', 'piece', '12']);
  expect(searchWords('La Une')).toEqual(['la', 'une']);
  expect(searchWords(' "?" ')).toEqual([]);
});

it('sépare la série et le tome d’un titre', () => {
  expect(splitTitle('Blacksad - Tome 3 - Ame rouge')).toEqual({ title: 'Ame rouge', series: 'Blacksad', volume: 3 });
  expect(splitTitle('Blacksad, tome 1')).toEqual({ title: 'Blacksad, tome 1', series: 'Blacksad', volume: 1 });
  expect(splitTitle('Astérix le Gaulois')).toEqual({ title: 'Astérix le Gaulois', series: null, volume: null });
});

it('trouve toutes les éditions, ou une seule ligne avec la plus récente', async () => {
  const { search, getText } = setup(BNF, OPEN_LIBRARY);
  const all = await search('blacksad âme rouge', options);
  expect(all.incomplete).toBe(false);
  expect(all.results.length).toBeGreaterThan(1);
  expect(all.results.find(({ isbn }) => isbn === '9782205059250')).toMatchObject({
    title: 'Ame rouge', series: 'Blacksad', volume: 3, authors: ['Juan Díaz Canales', 'Juanjo Guarnido'], publisher: 'Dargaud', year: 2006,
  });
  expect(new Set(all.results.map(({ isbn }) => isbn)).size).toBe(all.results.length);

  const latest = await search('blacksad âme rouge', { ...options, editions: 'latest' });
  expect(latest.results.length).toBeLessThan(all.results.length);
  expect(latest.results[0]!.isbns.length).toBeGreaterThan(1);
  const years = all.results.filter(({ isbn }) => latest.results[0]!.isbns.includes(isbn)).map(({ year }) => year ?? 0);
  expect(latest.results[0]!.year).toBe(Math.max(...years));
  expect((await search('blacksad âme rouge', { ...options, limit: 1 })).results).toHaveLength(1);
  // Google n'est pas dérangé quand les autres ont répondu.
  expect(getText.mock.calls.every(([url]) => !url.includes('google'))).toBe(true);
});

it('n’envoie que les mots et la langue', async () => {
  const { search, getText } = setup(NO_BNF, '{"docs":[]}', GOOGLE);
  await search('Blacksad "rouge', options);
  const urls = getText.mock.calls.map(([url]) => decodeURIComponent(url));
  expect(urls[0]).toContain('(bib.title all "blacksad" or bib.author all "blacksad") and (bib.title all "rouge" or bib.author all "rouge")');
  expect(urls[0]).toContain('bib.language any "fre"');
  expect(urls[1]).toMatch(/q=blacksad rouge language:fre$/);
  expect(urls[2]).toContain('lr=fr&q=blacksad rouge');
  getText.mockClear();
  await search('blacksad', { ...options, frenchOnly: false });
  expect(getText.mock.calls.map(([url]) => decodeURIComponent(url)).join()).not.toMatch(/bib\.language|language:fre|lr=fr/);
});

it('lit Open Library avec sa couverture, et se passe de la BnF en panne', async () => {
  const { search } = setup(null, OPEN_LIBRARY);
  const progress = jest.fn();
  const { results, incomplete } = await search('blacksad canales 4', options, progress);
  expect(incomplete).toBe(true);
  expect(results).toEqual([{
    title: 'Blacksad, tome 4', series: 'Blacksad', volume: 4, authors: ['Juan Díaz Canales', 'Juanjo Guarnido'], publisher: 'Dargaud', year: 2010,
    isbn: '9782205063134', isbns: ['9782205063134'], coverUrls: ['https://covers.openlibrary.org/b/id/6681734-L.jpg?default=false'],
  }]);
});

it('demande à Google en dernier recours, et distingue « rien » de « hors ligne »', async () => {
  const google = await setup(NO_BNF, '{"docs":[]}', GOOGLE).search('blacksad ame rouge', options);
  expect(google.results[0]).toMatchObject({ isbn: '9782205147254', series: 'Blacksad', volume: 3 });
  expect(await setup(NO_BNF, '{"docs":[]}', '<feed/>').search('zzz', options)).toEqual({ results: [], incomplete: false });
  await expect(setup(null, null).search('blacksad', options)).rejects.toThrow('vérifiez la connexion');
  await expect(setup(BNF, null).search('?', options)).rejects.toThrow('Tapez un titre');
});

it('montre les premiers résultats sans attendre la source la plus lente', async () => {
  let release = () => undefined as void;
  const slow = new Promise<string>((resolve) => (release = () => resolve(OPEN_LIBRARY)));
  const search = createTextSearch({ getText: async (url) => (url.includes('bnf.fr') ? BNF : slow) });
  const first = await new Promise<number>((resolve) => {
    void search('blacksad', options, (results) => resolve(results.length));
  });
  expect(first).toBeGreaterThan(0);
  release();
});

it('classe le titre exact avant les livres qui en parlent, et ne réunit pas deux homonymes', () => {
  const candidate = (isbn: string, title: string, author: string, year: number): Candidate => ({
    isbn, title, series: null, volume: null, authors: [author], publisher: null, year, coverUrls: [], searchable: `${title} ${author}`,
  });
  const list = [
    candidate('1', 'L’Étranger d’Albert Camus, étude complète', 'Jean Dupont', 1990),
    candidate('2', 'L’étranger', 'Albert Camus', 1971),
    candidate('3', 'L’Étranger', 'Albert Camus', 2013),
    candidate('4', 'L’Étranger, Camus', 'Pierre Rey', 1976),
    // Un mot trouvé seulement dans le sous-titre ne suffit pas à passer devant.
    { ...candidate('0', 'L’année 1992 dans le Monde', 'Brigitte Camus', 1993), searchable: 'chronologie France et étranger Camus' },
  ];
  const ids = (editions: 'all' | 'latest') =>
    rankCandidates(['etranger', 'camus'], [list], { limit: 10, editions, frenchOnly: true }).map(({ isbn }) => isbn);
  expect(ids('all').slice(0, 2)).toEqual(['2', '3']);
  expect(ids('latest')).toEqual(['3', '4', '0', '1']);
  const homonyms = [candidate('5', 'Bug', 'Enki Bilal', 2017), candidate('6', 'Bug', 'Jean Martin', 2001)];
  expect(rankCandidates(['bug'], [homonyms], { limit: 10, editions: 'latest', frenchOnly: true })).toHaveLength(2);
});
