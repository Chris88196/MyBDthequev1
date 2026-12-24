import { Platform, useColorScheme } from 'react-native';

/** Couleurs du logo, identiques dans les deux thèmes. */
export const brand = {
  violet: '#873EFF',
  /** Réservé aux éléments importants : bouton principal, progression, filets. */
  gradient: 'linear-gradient(120deg, #7138F5 0%, #A33DF0 48%, #FF8A32 100%)',
  onBrand: '#FFFFFF',
  /** Fond du logo complet, dans les deux thèmes. */
  night: '#020111',
  slogan: '#AC6BF5',
};

const dark = {
  background: '#0D0E19',
  /** Barres de navigation. */
  backgroundAlt: '#141629',
  surface: '#1B1E34',
  surfaceAlt: '#222640',
  /** Champs de saisie, posés sur une carte ou sur le fond. */
  field: 'rgba(13, 14, 25, 0.55)',
  text: '#F7F5FC',
  textMuted: '#AAA9BC',
  textFaint: '#74758C',
  accent: '#AC79FF',
  /** Violet voilé : onglet actif, bords mis en valeur. */
  accentSoft: 'rgba(135, 62, 255, 0.24)',
  highlight: '#FFB15B',
  border: 'rgba(172, 121, 255, 0.16)',
  danger: '#FF8095',
  halo: 'rgba(135, 62, 255, 0.26)',
  haloWarm: 'rgba(255, 138, 50, 0.12)',
  shadow: 'rgba(3, 2, 12, 0.45)',
};
/** Le cahier graphique ne décrit que le sombre : ce thème en est la déclinaison claire. */
const light: typeof dark = {
  background: '#F6F4FC',
  backgroundAlt: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#F0EBFB',
  field: '#FFFFFF',
  text: '#17152A',
  textMuted: '#5B5875',
  textFaint: '#6F6C88',
  accent: '#6426D9',
  accentSoft: 'rgba(135, 62, 255, 0.16)',
  highlight: '#B4530A',
  border: 'rgba(100, 38, 217, 0.18)',
  danger: '#B3261E',
  halo: 'rgba(135, 62, 255, 0.16)',
  haloWarm: 'rgba(255, 138, 50, 0.12)',
  shadow: 'rgba(60, 30, 120, 0.14)',
};

export type Theme = typeof dark;
export const themes = { light, dark };

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Manrope est intégrée à l'application par `expo-font` (app.json). iOS la nomme autrement qu'Android. */
const manrope = (android: string, ios: string) => Platform.select({ ios: `Manrope-${ios}`, default: `Manrope_${android}` });
export const fonts = {
  regular: manrope('400Regular', 'Regular'),
  semiBold: manrope('600SemiBold', 'SemiBold'),
  bold: manrope('700Bold', 'Bold'),
  extraBold: manrope('800ExtraBold', 'ExtraBold'),
};

export const radius = { cover: 8, field: 14, card: 20 };
/** Durée des transitions, en millisecondes. */
export const MOTION_MS = 180;
