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
  /** Pour une barre peu haute ; la zone à toucher reste large. */
  small?: boolean;
}

/** Bouton rond réduit à son icône. */
export function IconButton({ icon, label, onPress, selected, disabled, main, small }: Props) {
  const theme = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={small ? 8 : 4}
      style={[
        styles.button,
        { backgroundColor: selected ? brand.violet : theme.surfaceAlt, borderColor: selected ? brand.violet : theme.border },
        main && styles.main,
        small && styles.small,
        disabled && styles.disabled,
      ]}>
      <SymbolView name={icon} size={main ? 30 : small ? 18 : 22} tintColor={selected || main ? brand.onBrand : theme.text} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  button: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  small: { width: 30, height: 30, borderRadius: 15 },
  disabled: { opacity: 0.5 },
  main: {
    width: 60, height: 60, borderRadius: 30, borderWidth: 0, backgroundColor: brand.violet, backgroundImage: brand.gradient,
    boxShadow: '0px 6px 18px rgba(135, 62, 255, 0.35)',
  },
});
