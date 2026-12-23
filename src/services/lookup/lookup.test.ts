import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseBnf, toVolume } from './bnf';
import { createBookLookup } from './bookLookup';
import { parseOpenLibrary } from './openLibrary';

/** Réponses réelles de la BnF, enregistrées le 23 décembre 2026. */
const bnf = (name: string) => readFileSync(join(__dirname, '../../../test/fixtures', `bnf-${name}.xml`), 'utf8');
const openLibrary = (details: object) => JSON.stringify({ 'ISBN:x': { details } });
const aldebaran = {
  title: 'La catastrophe', series: ["Les Mondes d'Aldébaran (1)"], authors: [{ name: 'Léo' }], publishers: ['Dargaud'],
  publish_date: 'January 1, 2000', covers: [3091094],
};

it('lit une bande dessinée : titre du tome, série, scénariste et dessinateur', () => {
  expect(parseBnf(bnf('9782205059250'))).toEqual({
    title: 'Ame rouge', series: 'Blacksad', volume: 3, authors: ['Juan Díaz Canales', 'Juanjo Guarnido'], publisher: 'Dargaud',
    year: 2006, summary: expect.stringMatching(/^Cet épisode est enrichi/), coverUrls: [expect.stringContaining('cb43464738d')],
  });
  expect(parseBnf(bnf('9782723488525'))).toMatchObject({ title: 'Romance dawn', series: 'One piece', volume: 1, year: 2013 });
  expect(parseBnf(bnf('9782012101333'))).toMatchObject({ title: 'Astérix le Gaulois', series: "Une aventure d'Astérix", volume: 1 });
});

it('ne prend pas une collection d’éditeur pour une série', () => {
  expect(parseBnf(bnf('9782253006329'))).toMatchObject({
    title: 'Vingt mille lieues sous les mers', series: null, volume: null, authors: ['Jules Verne'], year: 2001,
  });
  expect(parseBnf(bnf('introuvable'))).toBeNull();
});

it('lit un numéro de tome seulement s’il est sûr', () => {
  expect(['3', 'tome 12', '7-8', 'HS 1', 'hors-série 2', '', null].map(toVolume)).toEqual([3, 12, null, null, null, null, null]);
});

it('lit Open Library', () => {
  expect(parseOpenLibrary(JSON.parse(openLibrary(aldebaran)))).toMatchObject({
    title: 'La catastrophe', series: "Les Mondes d'Aldébaran", volume: 1, authors: ['Léo'], publisher: 'Dargaud', year: 2000,
  });
  expect(parseOpenLibrary({})).toBeNull();
});

function setup(answers: { bnf: string | Error; openLibrary: string | Error }, covers: string[] = []) {
  const tried: string[] = [];
  const lookup = createBookLookup({
    getText: async (url) => {
      const answer = url.includes('bnf.fr') ? answers.bnf : answers.openLibrary;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    download: async (url) => {
      tried.push(url);
      if (!covers.some((part) => url.includes(part))) throw new Error('404');
      return `file:///${tried.length}.jpg`;
    },
  });
  return { lookup, tried };
}

it('préfère la BnF et cherche la couverture ailleurs si elle n’en a pas', async () => {
  const { lookup, tried } = setup({ bnf: bnf('9782205059250'), openLibrary: openLibrary(aldebaran) }, ['/id/3091094']);
  const result = await lookup('2205059254');
  expect(result).toMatchObject({ book: { title: 'Ame rouge', publisher: 'Dargaud' }, coverUri: 'file:///2.jpg' });
  expect(result!.book).not.toHaveProperty('coverUrls');
  expect(tried[0]).toContain('catalogue.bnf.fr/couverture');
});

it('se contente d’une source quand l’autre est en panne', async () => {
  const { lookup } = setup({ bnf: new Error('panne'), openLibrary: openLibrary(aldebaran) });
  expect(await lookup('9782205049671')).toMatchObject({ book: { title: 'La catastrophe' }, coverUri: null });
});

it('distingue un livre introuvable d’une panne', async () => {
  expect(await setup({ bnf: bnf('introuvable'), openLibrary: '{}' }).lookup('9782302090187')).toBeNull();
  await expect(setup({ bnf: bnf('introuvable'), openLibrary: new Error('x') }).lookup('9782302090187')).rejects.toThrow('connexion');
});
