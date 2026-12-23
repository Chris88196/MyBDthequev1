import { parseIsbn } from './isbn';

const SEPARATOR = String.raw`[\s.\-\u2010-\u2015\u2212]{0,3}`;
const digits = (count: number) => `(?:${SEPARATOR}\\d){${count}}`;
/** L'anticipation permet d'examiner aussi les numéros qui se chevauchent. */
const ISBN13 = new RegExp(`(?=(9${SEPARATOR}7${SEPARATOR}[89]${digits(10)}))`, 'g');
/** Sans le mot ISBN devant, dix chiffres peuvent être un numéro de téléphone. */
const ISBN10 = new RegExp(`[I1l|][S5][B8]N\\D{0,12}?(\\d${digits(8)}${SEPARATOR}[\\dX])(?!\\d)`, 'gi');

/** Confusions courantes de la lecture automatique ; la clé de contrôle écarte les mauvaises corrections. */
const LOOKALIKES: Record<string, string> = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', Z: '2', S: '5', B: '8' };
const fixDigits = (text: string) => text.replace(/[OoQDIl|ZSB]/g, (letter) => LOOKALIKES[letter]!);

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
    inLines(ISBN13, fixDigits) ??
    // Sous un code-barres, le numéro est souvent lu en plusieurs morceaux.
    firstValid(text, ISBN13) ??
    firstValid(text, ISBN10)
  );
}
