import { useColorScheme } from 'react-native';

const light = {
  background: '#FAF8F5',
  surface: '#FFFFFF',
  text: '#1F1B16',
  textMuted: '#655D52',
  primary: '#8A3B12',
  onPrimary: '#FFFFFF',
  border: '#DDD5CA',
  danger: '#B3261E',
};
const dark: typeof light = {
  background: '#17130F',
  surface: '#241F1A',
  text: '#F1E9DF',
  textMuted: '#B9AEA0',
  primary: '#FFB68E',
  onPrimary: '#4A1C03',
  border: '#443B32',
  danger: '#F2B8B5',
};

export type Theme = typeof light;
export const themes = { light, dark };

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
