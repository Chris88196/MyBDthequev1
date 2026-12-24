/** Forme comparable : sans accents, sans casse, ligatures développées. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    // Accents latins d'abord : \p{M} est lent sur téléphone et ne sert qu'aux autres écritures.
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\u0000-\u024f]+/g, (rest) => rest.replace(/\p{M}/gu, ''))
    .replace(/\s+/g, ' ')
    .trim();
}
