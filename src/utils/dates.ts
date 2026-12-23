/** Lit « 2006 », « 11/2006 » ou « 03/11/2006 » ; renvoie la forme ISO, ou null si invalide. */
export function parseFrenchDate(text: string): string | null {
  const match = /^(?:(?:(\d{1,2})[/.-])?(\d{1,2})[/.-])?(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  if (Number(year) < 1000) return null;
  if (!month) return year!;
  if (Number(month) < 1 || Number(month) > 12) return null;
  const yearMonth = `${year}-${month.padStart(2, '0')}`;
  if (!day) return yearMonth;
  const date = new Date(`${yearMonth}-${day.padStart(2, '0')}T00:00:00Z`);
  // Le 31/02 est refusé, ou décalé au mois suivant selon le moteur : les deux cas sont écartés.
  if (Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(day) || Number(day) === 0) return null;
  return `${yearMonth}-${day.padStart(2, '0')}`;
}

export function formatFrenchDate(iso: string | null): string {
  return iso ? iso.split('-').reverse().join('/') : '';
}
