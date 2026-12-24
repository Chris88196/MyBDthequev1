import { normalizeText } from '@/utils/text';

/**
 * Forme comparable d'un nom de série : « Une aventure d'Astérix », « Les aventures d'Astérix » et
 * « Astérix (bande dessinée) » désignent la même.
 */
export const seriesKey = (name: string) =>
  normalizeText(name.replace(/\([^)]*\)/g, ' ').replace(/&/g, ' et '))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/^(?:une aventure|les aventures) (?:de |d |du |des )/, '')
    .replace(/^(?:le|la|les|l) (?=.)/, '');
