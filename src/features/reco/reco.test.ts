import type { SearchResult, TextSearch } from '@/services/lookup/textSearch';
import type { Proposal } from '@/types/reco';

import { book, setupCatalog, MES_BD } from '../../../test/catalog';
import { createOwnedCheck, parseAnswer } from './answer';
import { checkProposal } from './checkProposal';
import { buildRequest } from './request';

const proposal = (extra: Partial<Proposal> = {}): Proposal => ({ title: 'Fondu au noir', series: null, authors: ['Ed Brubaker'], reason: 'Parce que.', ...extra });
const result = (extra: Partial<SearchResult> = {}): SearchResult => ({
  isbn: '9782756095042', isbns: ['9782756095042'], title: 'Fondu au noir', series: null, volume: null, authors: ['Ed Brubaker'],
  publisher: null, year: 2017, coverUrls: [], ...extra,
});

describe('demande', () => {
  const work = { title: 'Seul', series: null, volume: null, authors: null, rating: null };

  it('réunit les tomes d’une série avec leur note moyenne, les mieux notées d’abord', async () => {
    const { catalog } = await setupCatalog();
    for (const [volume, rating] of [[1, 5], [2, 4], [3, null], [5, null]] as const) {
      const id = await catalog.create(book({ title: `T${volume}`, series: 'Blacksad', volume }), null);
      if (rating) await catalog.setRating(id, rating);
    }
    await catalog.setRating(await catalog.create(book({ title: 'Maus', authors: ['Art Spiegelman'] }), null), 5);
    await catalog.create(book({ title: 'A | B', authors: [] }), null);
    const works = await catalog.list({ collectionId: MES_BD, search: '', sort: 'TITLE', reversed: false, collapsed: false }, 0, 1000);
    expect(buildRequest(' un polar\n noir ', works)).toContain(`Ma demande : un polar noir

Ma collection, avec mes notes sur 5 :
- Maus (Art Spiegelman), note 5/5
- Série Blacksad (Juan Díaz Canales, Juanjo Guarnido), tomes 1 à 3, 5, note 4,5/5
- A / B, non noté
`);
  });

  it('accepte une demande et une collection vides, et dit ce qui n’est pas listé', () => {
    expect(buildRequest('', [])).toMatch(/similaires à ma collection[^]*aucune en particulier[^]*\(vide\)[^]*ont eu du succès/);
    expect(buildRequest('', Array.from({ length: 803 }, (_, index) => ({ ...work, title: `T${index}` })))).toContain('(et 3 autres, non listées)');
  });
});

describe('réponse', () => {
  const line = 'Le Chasseur | Parker | Richard Stark, Darwyn Cooke | Un braqueur.';
  const expected = { title: 'Le Chasseur', series: 'Parker', authors: ['Richard Stark', 'Darwyn Cooke'], reason: 'Un braqueur.' };

  it.each([
    ['bloc de code', `\`\`\`\nTitre | Série | Auteurs | Raison\n${line}\n\`\`\``],
    ['tableau', `Voici :\n| Titre | Série | Auteurs | Raison |\n|---|---|---|---|\n| **Le Chasseur** | Parker | Richard Stark et Darwyn Cooke | Un braqueur. |`],
    ['liste numérotée', `1. ${line}\r\n2. ${line}`],
  ])('lit un %s', (_, text) => expect(parseAnswer(text)).toEqual([expected]));

  it('ignore le reste, dont la demande recopiée par erreur', () => {
    expect(parseAnswer('Fondu au noir | - | Ed Brubaker | Hollywood.')).toEqual([proposal({ reason: 'Hollywood.' })]);
    expect(parseAnswer(buildRequest('un polar', [{ title: 'A | B | C | D', series: null, volume: null, authors: null, rating: 3 }]))).toEqual([]);
    expect(parseAnswer('')).toEqual([]);
    expect(parseAnswer(Array.from({ length: 50 }, (_, index) => `Livre ${index} | - | X | Y`).join('\n'))).toHaveLength(20);
  });

  it('reconnaît une série ou une œuvre possédée, pas une adaptation d’un autre auteur', () => {
    const isOwned = createOwnedCheck([
      { title: 'Âme rouge', series: 'Blacksad', authors: 'Juan Díaz Canales' },
      { title: 'La Route', series: null, authors: 'Cormac McCarthy' },
    ]);
    expect(isOwned(proposal({ title: 'Quelque part entre les ombres', series: 'BLACKSAD' }))).toBe(true);
    expect(isOwned(proposal({ title: 'la route', authors: ['Cormac Mccarthy'] }))).toBe(true);
    expect(isOwned(proposal({ title: 'La Route', authors: ['Manu Larcenet'] }))).toBe(false);
  });
});

describe('vérification', () => {
  const searching = (answer: (text: string) => SearchResult[], incomplete = false) =>
    jest.fn<ReturnType<TextSearch>, Parameters<TextSearch>>(async (text) => ({ results: answer(text), incomplete }));

  it('choisit le premier tome d’une série, jamais un autre', async () => {
    const third = result({ title: 'Le Tueur, tome 3', series: 'Le Tueur', volume: 3 });
    const first = result({ title: 'Long feu', series: 'Le Tueur', volume: 1, isbn: '9782203389014' });
    const tueur = proposal({ title: 'Le Tueur, tome 1', series: 'Le Tueur', authors: ['Matz'] });
    expect(await checkProposal(searching(() => [third, first]), tueur)).toMatchObject({ kind: 'found', book: { isbn: '9782203389014' } });
    expect(await checkProposal(searching(() => [third]), tueur)).toEqual({ kind: 'other' });
  });

  it('préfère la bande dessinée au roman qu’elle adapte', async () => {
    const novel = result({ title: 'Nuit de fureur', authors: ['Jim Thompson'], year: 2020 });
    const comic = result({ title: 'Nuit de fureur', authors: ['Jim Thompson', 'Matz'], year: 2008, isbn: '9782203003309' });
    const search = searching((text) => (/matz/i.test(text) ? [comic] : [novel, comic]));
    expect(await checkProposal(search, proposal({ title: 'Nuit de fureur', authors: ['Jim Thompson', 'Matz'] }))).toMatchObject({ book: { isbn: '9782203003309' } });
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('accepte un article ou une ponctuation différents, pas un titre voisin', async () => {
    const mystery = proposal({ title: 'Le Mystère de la rue des Saints-Pères', authors: ['Claude Izner'] });
    expect(await checkProposal(searching(() => [result({ title: 'Mystère rue des Saints-Pères' })]), mystery)).toMatchObject({ kind: 'found' });
    expect(await checkProposal(searching(() => [result({ title: 'Fondu au noir et blanc' })]), proposal())).toEqual({ kind: 'none' });
  });

  it('ne conclut pas quand un catalogue se tait', async () => {
    expect(await checkProposal(searching(() => [], true), proposal())).toEqual({ kind: 'unreachable' });
    expect(await checkProposal(jest.fn().mockRejectedValue(new Error('panne')), proposal())).toEqual({ kind: 'unreachable' });
  });
});
