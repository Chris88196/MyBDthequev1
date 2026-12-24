const sum = (digits: string, weight: (i: number) => number) =>
  [...digits].reduce((total, digit, i) => total + Number(digit) * weight(i), 0);

const check13 = (first12: string) => String((10 - (sum(first12, (i) => (i % 2 ? 3 : 1)) % 10)) % 10);
const check10 = (first9: string) => {
  const value = (11 - (sum(first9, (i) => 10 - i) % 11)) % 11;
  return value === 10 ? 'X' : String(value);
};

/** Retire tirets et espaces ; renvoie null si la clé de contrôle est fausse. */
export function parseIsbn(raw: string): string | null {
  const isbn = raw.replace(/[\s\-\u2010-\u2015]/g, '').toUpperCase();
  if (/^97[89]\d{10}$/.test(isbn)) return check13(isbn.slice(0, 12)) === isbn[12] ? isbn : null;
  if (/^\d{9}[\dX]$/.test(isbn)) return check10(isbn.slice(0, 9)) === isbn[9] ? isbn : null;
  return null;
}

export function toIsbn13(isbn: string): string {
  if (isbn.length === 13) return isbn;
  const base = `978${isbn.slice(0, 9)}`;
  return base + check13(base);
}

/** Les ISBN en 979 n'ont pas d'équivalent à dix chiffres. */
export function toIsbn10(isbn: string): string | null {
  if (isbn.length === 10) return isbn;
  if (!isbn.startsWith('978')) return null;
  const base = isbn.slice(3, 12);
  return base + check10(base);
}
