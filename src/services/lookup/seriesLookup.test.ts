import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createSeriesLookup } from './seriesLookup';
import { seriesKey } from './seriesName';
import { parseWikipedia } from './wikipedia';

/** Réponses réelles de Wikipédia et de la BnF, enregistrées le 23 décembre 2026 puis raccourcies. */
const fixture = (name: string) => readFileSync(join(__dirname, '../../../test/fixtures', name), 'utf8');
const xiii = fixture('wikipedia-xiii.json');
const blacksad = fixture('bnf-serie-blacksad.xml');
const page = (title: string, content: string) => ({ index: 1, title, revisions: [{ slots: { main: { content } } }] });
const wiki = (...pages: object[]) => ({ query: { pages } });
const comic = (count: string, more = '') => `{{Infobox Bande dessinée\n | charte = série${more}\n | nombre d'albums = ${count}\n}}`;

it('reconnaît les différentes formes d’un nom de série', () => {
  expect(["Une aventure d'Astérix", "Les Aventures d’Astérix", 'Astérix (bande dessinée)', 'ASTERIX'].map(seriesKey)).toEqual(Array(4).fill('asterix'));
  expect(seriesKey('Boule & Bill')).toBe(seriesKey('Boule et Bill'));
  expect(seriesKey('Les Aventures de Tintin')).toBe('tintin');
  expect(seriesKey('Les Mondes de Thorgal')).not.toBe(seriesKey('Thorgal'));
});

it('lit le nombre d’albums dans l’article de la série, pas dans un voisin', () => {
  expect(parseWikipedia(JSON.parse(xiii), 'XIII')).toEqual({
    total: 30, url: 'https://fr.wikipedia.org/wiki/XIII_(bande_dessin%C3%A9e)', imageUrl: expect.stringContaining('BD_XIII.jpg'),
  });
  expect(parseWikipedia(JSON.parse(xiii), 'XIII Mystery')).toMatchObject({ total: 14, imageUrl: null });
  expect(parseWikipedia(JSON.parse(xiii), 'Inconnue')).toBeNull();
  expect(parseWikipedia({}, 'XIII')).toBeNull();
});

it('n’accepte qu’un nombre d’albums clair', () => {
  const total = (count: string) => parseWikipedia(wiki(page('Série', comic(count))), 'Série')?.total;
  expect(['7 + 3 hors-série', '{{nobr|24 albums}}, dont un inachevé', "'''12'''", '{{41e|album}}', '', '12345'].map(total)).toEqual([
    7, 24, 12, null, null, null,
  ]);
  expect(parseWikipedia(JSON.parse(fixture('wikipedia-gaston.json')), 'Gaston')).toMatchObject({
    total: null, url: 'https://fr.wikipedia.org/wiki/Gaston_(bande_dessin%C3%A9e)',
  });
  expect(parseWikipedia(wiki(page('Série', comic('3').replace('= série', '= album'))), 'Série')).toBeNull();
});

function setup(answers: { wikipedia: string | Error; bnf?: string | Error }, images: string[] = []) {
  const asked: string[] = [];
  const answer = async (url: string) => {
    asked.push(url.includes('wikipedia') ? 'wikipedia' : 'bnf');
    const body = url.includes('wikipedia') ? answers.wikipedia : answers.bnf ?? '<a/>';
    if (body instanceof Error) throw body;
    return body;
  };
  const tried: string[] = [];
  const find = createSeriesLookup({
    getText: answer,
    download: async (url) => {
      tried.push(url);
      if (!images.some((part) => url.includes(part))) throw new Error('404');
      return url;
    },
  });
  return { find, asked, tried };
}

it('se passe de la BnF, lente, quand Wikipédia suffit', async () => {
  const { find, asked } = setup({ wikipedia: xiii });
  expect(await find('XIII', false)).toEqual({ total: 30, atLeast: false, wikipediaUrl: expect.stringContaining('/wiki/XIII'), pictureUri: null, incomplete: false });
  expect(asked).toEqual(['wikipedia']);
});

it('prend à la BnF le dernier tome et la couverture du premier, en français d’abord', async () => {
  const { find, tried } = setup({ wikipedia: new Error('429'), bnf: blacksad }, ['9782205049657']);
  expect(await find('Blacksad', true)).toEqual({
    total: 7, atLeast: true, wikipediaUrl: null, pictureUri: expect.stringContaining('9782205049657'), incomplete: true,
  });
  expect(tried).toHaveLength(2);
});

it('passe aux tomes suivants, puis à l’image de Wikipédia', async () => {
  expect((await setup({ wikipedia: '{}', bnf: blacksad }, ['9782205085334']).find('Blacksad', true)).pictureUri).toContain('9782205085334');
  expect((await setup({ wikipedia: xiii }, ['BD_XIII']).find('XIII', true)).pictureUri).toContain('wikimedia');
});

it('distingue une série inconnue d’une panne', async () => {
  expect(await setup({ wikipedia: '{}' }).find('Inconnue', true)).toEqual({ total: null, atLeast: true, wikipediaUrl: null, pictureUri: null, incomplete: false });
  const down = new Error('panne');
  await expect(setup({ wikipedia: down, bnf: down }).find('Inconnue', true)).rejects.toThrow('connexion');
});

it('garde l’article de Wikipédia même si son nombre d’albums n’est pas clair', async () => {
  const { find, asked } = setup({ wikipedia: fixture('wikipedia-gaston.json') });
  expect(await find('Gaston', false)).toMatchObject({ total: null, atLeast: true, wikipediaUrl: expect.stringContaining('/wiki/Gaston') });
  expect(asked).toEqual(['wikipedia', 'bnf']);
});
