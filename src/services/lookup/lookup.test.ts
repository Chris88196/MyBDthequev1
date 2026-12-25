import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseBnf, toVolume } from './bnf';
import { createBookLookup } from './bookLookup';
import { parseGoogle } from './googleBooks';
import { parseOpenLibrary } from './openLibrary';

/** Réponses réelles de la BnF, enregistrées le 23 décembre 2026. */
const bnf = (name: string) => readFileSync(join(__dirname, '../../../test/fixtures', `bnf-${name}.xml`), 'utf8');
const google = (name: string) => readFileSync(join(__dirname, '../../../test/fixtures', `google-${name}.xml`), 'utf8');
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

it('lit Google Livres, seulement si l’ISBN est le bon', () => {
  expect(parseGoogle(google('9782756066455'), '9782756066455')).toEqual({
    title: 'Le marché des coccinelles', series: null, volume: null, authors: ['Louise Joor'], publisher: null, year: 2016,
    summary: expect.stringMatching(/^Initiée par sa mère à la fonction d'appeleur/), coverUrls: [],
  });
  expect(parseGoogle(google('9782505115472'), '9782505115472')).toMatchObject({ series: 'Keroro', volume: 32, publisher: 'Kana', year: 2023 });
  expect(parseGoogle(google('9782505115472'), '9782756066455')).toBeNull();
  expect(parseGoogle(google('introuvable'), '9782999999990')).toBeNull();
});

function setup(answers: { bnf: string | Error; openLibrary: string | Error; google?: string | Error }, covers: string[] = []) {
  const tried: string[] = [];
  const { findByIsbn: lookup, findMissing } = createBookLookup({
    getText: async (url) => {
      const answer = url.includes('bnf.fr') ? answers.bnf
        : url.includes('google') ? answers.google ?? google('introuvable') : answers.openLibrary;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    download: async (url) => {
      tried.push(url);
      if (!covers.some((part) => url.includes(part))) throw new Error('404');
      return `file:///${tried.length}.jpg`;
    },
  });
  return { lookup, findMissing, tried };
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
  const down = new Error('panne');
  await expect(setup({ bnf: bnf('introuvable'), openLibrary: down }).lookup('9782302090187')).rejects.toThrow('n’a pas répondu');
  await expect(setup({ bnf: down, openLibrary: down, google: down }).lookup('9782302090187')).rejects.toThrow('connexion');
});

it('passe par Google si la BnF ne trouve rien ou ne répond pas, et complète avec Open Library', async () => {
  for (const answer of [bnf('introuvable'), new Error('panne')]) {
    const { lookup } = setup({ bnf: answer, openLibrary: openLibrary(aldebaran), google: google('9782756066455') });
    expect(await lookup('9782756066455')).toMatchObject({ book: { title: 'Le marché des coccinelles', publisher: 'Dargaud', year: 2016 } });
  }
});

it('interroge Google à une seconde adresse si la première refuse', async () => {
  const { findByIsbn } = createBookLookup({
    getText: async (url) => {
      if (url.includes('www.google.com')) throw new Error('403');
      return url.includes('google') ? google('9782800100302') : url.includes('bnf.fr') ? bnf('introuvable') : '{}';
    },
    download: async (url) => url,
  });
  expect(await findByIsbn('2800100303')).toMatchObject({ book: { title: '60 gags de Boule et Bill', authors: ['Jean Roba'] } });
});

it('complète une fiche : couverture même pour un livre inconnu, et seulement si elle manque', async () => {
  const none = { bnf: bnf('introuvable'), openLibrary: '{}' };
  const unknown = setup(none, ['images/P/2800100303']);
  expect(await unknown.findMissing('2800100303', true)).toEqual({ book: null, coverUri: 'file:///1.jpg', incomplete: false });
  // Open Library peut avoir la couverture d'un livre qu'elle ne connaît pas : un ISBN en 979 n'est pas chez Amazon.
  expect((await setup(none, ['openlibrary.org/b/isbn']).findMissing('9791041101207', true)).coverUri).not.toBeNull();
  expect(await setup(none).findMissing('2800100303', true)).toEqual({ book: null, coverUri: null, incomplete: false });
  const down = new Error('panne');
  const partial = setup({ bnf: bnf('9782205059250'), openLibrary: down });
  expect(await partial.findMissing('2205059254', false)).toMatchObject({ book: { title: 'Ame rouge' }, coverUri: null, incomplete: true });
  expect(partial.tried).toEqual([]);
  await expect(setup({ bnf: down, openLibrary: down, google: down }).findMissing('2800100303', true)).rejects.toThrow('connexion');
});

it('essaie Amazon en dernier pour la couverture, sauf pour un ISBN en 979', async () => {
  const { lookup, tried } = setup({ bnf: bnf('9782205059250'), openLibrary: '{}' }, ['images/P/2205059254']);
  expect((await lookup('9782205059250'))!.coverUri).toBe('file:///3.jpg');
  expect(tried[2]).toContain('amazon');
  const other = setup({ bnf: bnf('9782205059250'), openLibrary: '{}' });
  expect((await other.lookup('9791041101207'))!.coverUri).toBeNull();
  expect(other.tried.some((url) => url.includes('amazon'))).toBe(false);
});
