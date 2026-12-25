/** Une cellule contenant le séparateur, un guillemet ou un retour à la ligne est mise entre guillemets. */
export const writeDelimited = (rows: string[][], separator: string): string =>
  rows
    .map((row) => row.map((cell) => (cell.includes(separator) || /["\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(separator))
    .join('\r\n') + '\r\n';

/** Le séparateur est celui qui revient le plus dans la première ligne : un tableur peut l'avoir changé. */
export function parseDelimited(text: string): string[][] {
  const header = text.split(/\r?\n/, 1)[0]!;
  const count = (separator: string) => header.split(separator).length;
  const separator = [';', '\t', ','].reduce((best, other) => (count(other) > count(best) ? other : best));

  const rows: string[][] = [];
  let row: string[] = [];
  let at = 0;
  while (at < text.length) {
    let cell = '';
    if (text[at] === '"') {
      for (at++; ; ) {
        const end = text.indexOf('"', at);
        if (end < 0) throw new Error('Fichier incomplet : un guillemet n’est pas refermé.');
        cell += text.slice(at, end);
        at = end + 1;
        if (text[at] !== '"') break;
        cell += '"';
        at++;
      }
    }
    const start = at;
    while (at < text.length && text[at] !== separator && text[at] !== '\n' && text[at] !== '\r') at++;
    row.push(cell + text.slice(start, at));
    if (text[at] === separator) {
      at++;
      if (at < text.length) continue;
      row.push('');
    }
    if (text[at] === '\r') at++;
    if (text[at] === '\n') at++;
    rows.push(row);
    row = [];
  }
  return rows;
}
