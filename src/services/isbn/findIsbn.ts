import { parseIsbn } from './isbn';

/** Tirets, espaces, points, ou marques parasites entre les chiffres. */
const SEPARATOR = String.raw`[^\p{L}\d]{0,4}`;
const digits = (count: number) => `(?:${SEPARATOR}\\d){${count}}`;
/** L'anticipation permet d'examiner aussi les numéros qui se chevauchent. */
const ISBN13 = new RegExp(`(?=(9${SEPARATOR}7${SEPARATOR}[89]${digits(10)}))`, 'gu');
/** Sans le mot ISBN devant, dix chiffres peuvent être un numéro de téléphone. */
/** Le I, trop fin, est parfois perdu. */
const ISBN_WORD = String.raw`(?:[I1l|][.\s]?)?[S5][.\s]?[B8][.\s]?[NM]`;
const ISBN10 = new RegExp(`${ISBN_WORD}(?:[\\s-]*1[03](?!\\d))?\\D{0,12}?(\\d${digits(8)}${SEPARATOR}[\\dX])(?!\\d)`, 'giu');
/** Ancien ISBN sans le mot ISBN : accepté seulement s'il est découpé par trois tirets, comme 2-205-05925-4. */
const HYPHENATED10 = /(?<![\d-])(\d{1,5}\s?[-\u2010-\u2015]\s?\d{2,7}\s?[-\u2010-\u2015]\s?\d{1,6}\s?[-\u2010-\u2015]\s?[\dX])(?![\d-])/gi;

/** Livre francophone dont un tiret a été lu comme un espace ou un point : 2-8001 0030-3. */
const FRENCH10 = /(?<![\d.-])(2[\s.\-\u2010-\u2015]{1,3}\d{2,7}[\s.\-\u2010-\u2015]{1,3}\d{1,6}[\s.\-\u2010-\u2015]{1,3}[\dX])(?![\d-])/gi;
/** Ce qui suit le mot ISBN et ressemble à un numéro, même mal lu. */
const AFTER_WORD = new RegExp(`${ISBN_WORD}[\\s:.-]*([\\dX][\\dX\\s.\\-\\u2010-\\u2015]{6,20})`, 'giu');

/** Confusions courantes de la lecture automatique ; la clé de contrôle écarte les mauvaises corrections. */
const LOOKALIKES: Record<string, string> = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', Z: '2', S: '5', B: '8', G: '6' };
const fixDigits = (text: string) => text.replace(/[OoQDIl|ZSBG]/g, (letter) => LOOKALIKES[letter]!);

function firstValid(text: string, pattern: RegExp): string | null {
  for (const match of text.matchAll(pattern)) {
    const isbn = parseIsbn(match[1]!.replace(/[^\dXx]/g, ''));
    if (isbn) return isbn;
  }
  return null;
}

/** Trouve un ISBN valide dans un texte lu sur une photo, du plus sûr au moins sûr. */
export function findIsbn(blocks: string[]): string | null {
  const text = blocks.join('\n');
  const lines = text.split('\n');
  const inLines = (pattern: RegExp, prepare = (line: string) => line) => {
    for (const line of lines) {
      const isbn = firstValid(prepare(line), pattern);
      if (isbn) return isbn;
    }
    return null;
  };
  return (
    inLines(ISBN13) ??
    inLines(ISBN10) ??
    inLines(HYPHENATED10) ??
    inLines(FRENCH10) ??
    inLines(ISBN13, fixDigits) ??
    inLines(ISBN10, fixDigits) ??
    inLines(HYPHENATED10, fixDigits) ??
    // Sous un code-barres, le numéro est souvent lu en plusieurs morceaux.
    firstValid(text, ISBN13) ??
    firstValid(text, ISBN10)
  );
}

/** Numéro qui suit le mot ISBN mais dont la clé est fausse : à corriger à la main plutôt qu'à retaper. */
export function findDoubtfulIsbn(blocks: string[]): string | null {
  for (const match of fixDigits(blocks.join('\n')).matchAll(AFTER_WORD)) {
    const digits = match[1]!.split('\n')[0]!.replace(/[^\dXx]/g, '').toUpperCase();
    if (digits.length >= 8 && digits.length <= 13) return digits;
  }
  return null;
}
