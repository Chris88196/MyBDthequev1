import { findDoubtfulIsbn, findIsbn } from './findIsbn';

it.each([
  ['avec tirets', ['Dupuis', 'ISBN 978-2-8001-5155-7'], '9782800151557'],
  ['sous le code-barres', ['9 782800 151557'], '9782800151557'],
  ['code-barres lu en morceaux', ['9', '782800', '151557'], '9782800151557'],
  ['suivi d’un complément de prix', ['9 782800 151557 90000'], '9782800151557'],
  ['tirets longs et points', ['ISBN : 978–2.8001—5155 7'], '9782800151557'],
  ['lettres prises pour des chiffres', ['ISBN 978-2-8OOl-5l55-7'], '9782800151557'],
  ['ancien ISBN à dix chiffres', ['Dargaud', 'I.S.B.N. 1', 'ISBN 2-205-05925-4'], '2205059254'],
  ['ancien ISBN finissant par X', ['ISBN: 0-8044-2957-X'], '080442957X'],
  ['ancien ISBN sans le mot ISBN', ['2-205-05925-4   Dépôt légal 11/2005'], '2205059254'],
  ['ancien ISBN avec des points', ['I.S.B.N. 2 8001 0030 3'], '2800100303'],
  ['ancien ISBN aux chiffres pris pour des lettres', ['D. 1981/0089/57 - ISBN 2-8OO1-OO3O-3'], '2800100303'],
  ['ancien ISBN sans mot, un tiret perdu', ['D.1986/0089/57   2-8001 0030-3'], '2800100303'],
  ['ancien ISBN dont le I est perdu', ['SBN 2 8001 0030 3'], '2800100303'],
  ['libellé ISBN-10', ['ISBN-10: 2-205-05925-4'], '2205059254'],
  ['entouré d’autres numéros', ['12,50 € 54 9155 7', '51250', '9 782800" 151557 >', '14.8552.9'], '9782800151557'],
  ['numéro faux ignoré, bon numéro gardé', ['978-2-8001-5155-8', '978-2-8001-5155-7'], '9782800151557'],
])('lit un ISBN %s', (_case, blocks, expected) => {
  expect(findIsbn(blocks)).toBe(expected);
});

it.each([
  ['aucun texte', []],
  ['clé de contrôle fausse', ['ISBN 978-2-8001-5155-8']],
  ['dix chiffres sans le mot ISBN', ['Tél. 2205059254']],
  ['date et références à tirets', ['2-205-05925-5', '01-23-45-67-89', '11-2005-3']],
  ['code-barres d’un autre produit', ['3 017620 422003']],
])('ne trouve rien : %s', (_case, blocks) => {
  expect(findIsbn(blocks)).toBeNull();
});

it('propose un numéro mal lu à corriger, seulement après le mot ISBN', () => {
  expect(findDoubtfulIsbn(['D. 1981/0089/57', 'ISBN 2-8001-0080-3'])).toBe('2800100803');
  expect(findDoubtfulIsbn(['ISBN 2-8001'])).toBeNull();
  expect(findDoubtfulIsbn(['D. 1981/0089/57', '2-8001-0080-3'])).toBeNull();
});
