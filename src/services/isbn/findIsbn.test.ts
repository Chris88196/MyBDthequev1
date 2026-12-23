import { findIsbn } from './findIsbn';

it.each([
  ['avec tirets', ['Dupuis', 'ISBN 978-2-8001-5155-7'], '9782800151557'],
  ['sous le code-barres', ['9 782800 151557'], '9782800151557'],
  ['code-barres lu en morceaux', ['9', '782800', '151557'], '9782800151557'],
  ['suivi d’un complément de prix', ['9 782800 151557 90000'], '9782800151557'],
  ['tirets longs et points', ['ISBN : 978–2.8001—5155 7'], '9782800151557'],
  ['lettres prises pour des chiffres', ['ISBN 978-2-8OOl-5l55-7'], '9782800151557'],
  ['ancien ISBN à dix chiffres', ['Dargaud', 'I.S.B.N. 1', 'ISBN 2-205-05925-4'], '2205059254'],
  ['ancien ISBN finissant par X', ['ISBN: 0-8044-2957-X'], '080442957X'],
  ['numéro faux ignoré, bon numéro gardé', ['978-2-8001-5155-8', '978-2-8001-5155-7'], '9782800151557'],
])('lit un ISBN %s', (_case, blocks, expected) => {
  expect(findIsbn(blocks)).toBe(expected);
});

it.each([
  ['aucun texte', []],
  ['clé de contrôle fausse', ['ISBN 978-2-8001-5155-8']],
  ['dix chiffres sans le mot ISBN', ['Tél. 2205059254']],
  ['code-barres d’un autre produit', ['3 017620 422003']],
])('ne trouve rien : %s', (_case, blocks) => {
  expect(findIsbn(blocks)).toBeNull();
});
