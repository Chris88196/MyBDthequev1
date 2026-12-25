import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet } from 'react-native';

import { brand, useTheme } from './theme';
import { Touchable } from './Touchable';

interface Props {
  icon: Exclude<SymbolViewProps['name'], string>;
  label: string;
  onPress: () => void;
  /** Bouton à deux états : en service ou non. */
  selected?: boolean;
  disabled?: boolean;
  /** Action principale de l'écran, flottante et plus grande. */
  main?: boolean;
  /** Diamètre, 42 au départ ; la zone à toucher d'un petit bouton reste large. */
  size?: number;
  /** Action qui supprime. */
  danger?: boolean;
}

/** Bouton rond réduit à son icône. */
export function IconButton({ icon, label, onPress, selected, disabled, main, size = 42, danger }: Props) {
  const theme = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={size < 42 ? 8 : 4}
      style={[
        styles.button,
        { width: size, height: size, borderRadius: size / 2 },
        { backgroundColor: selected ? brand.violet : theme.surfaceAlt, borderColor: selected ? brand.violet : danger ? theme.danger : theme.border },
        main && styles.main,
        disabled && styles.disabled,
      ]}>
      <SymbolView name={icon} size={main ? 30 : size < 42 ? Math.round(size * 0.6) : 22} tintColor={selected || main ? brand.onBrand : danger ? theme.danger : theme.text} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  main: {
    width: 60, height: 60, borderRadius: 30, borderWidth: 0, backgroundColor: brand.violet, backgroundImage: brand.gradient,
    boxShadow: '0px 6px 18px rgba(135, 62, 255, 0.35)',
  },
});
