import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop, Rule } from './Brand';
import { brand, fonts, radius, useTheme } from './theme';
import { Touchable } from './Touchable';

/** `header` : bandeau qui reste en haut, au-dessus de ce qui défile. */
export function Screen({ title, header, children }: { title?: string; header?: ReactNode; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: theme.background }, header ? { paddingTop: insets.top + 8 } : null]}>
      <Backdrop />
      {header}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.screen,
          { paddingTop: title ? insets.top + 16 : 16, paddingBottom: insets.bottom + 32 },
        ]}>
        {title ? <ScreenTitle>{title}</ScreenTitle> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function ScreenTitle({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
        {children}
      </Text>
      <Rule />
    </View>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          backgroundImage: `linear-gradient(160deg, ${theme.surfaceAlt} 0%, ${theme.surface} 60%)`,
          borderColor: theme.border,
          boxShadow: `0px 8px 24px ${theme.shadow}`,
        },
      ]}>
      <Text accessibilityRole="header" style={[styles.cardTitle, { color: theme.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

interface BodyProps {
  children: ReactNode;
  tone?: 'default' | 'muted' | 'danger' | 'highlight';
  strong?: boolean;
  /** Coupe le texte après ce nombre de lignes. */
  lines?: number;
}

export function Body({ children, tone = 'default', strong = false, lines }: BodyProps) {
  const theme = useTheme();
  const color = { default: theme.text, muted: theme.textMuted, danger: theme.danger, highlight: theme.highlight }[tone];
  return <Text numberOfLines={lines} style={[styles.body, strong && styles.strong, { color }]}>{children}</Text>;
}

/** Nombre mis en valeur à l'intérieur d'un texte. */
export function Figure({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.strong, { color: theme.accent }]}>{children}</Text>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** Absent : action principale. Présent : choix retenu ou non, ou action secondaire si `false`. */
  selected?: boolean;
  tone?: 'primary' | 'danger';
  icon?: Exclude<SymbolViewProps['name'], string>;
  /** À donner si le texte affiché est abrégé. */
  accessibilityLabel?: string;
}

export function Button({ label, onPress, busy = false, disabled = false, selected, tone = 'primary', icon, accessibilityLabel }: ButtonProps) {
  const theme = useTheme();
  const filled = selected !== false;
  const inactive = busy || disabled;
  const danger = tone === 'danger';
  const labelColor = filled ? brand.onBrand : danger ? theme.danger : theme.text;
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ busy, disabled: inactive, selected }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.button,
        filled
          ? { backgroundColor: brand.violet, borderColor: brand.violet }
          : { backgroundColor: theme.surfaceAlt, borderColor: danger ? theme.danger : theme.border },
        selected === undefined && styles.main,
      ]}>
      {busy ? <ActivityIndicator color={labelColor} /> : icon ? <SymbolView name={icon} size={20} tintColor={labelColor} /> : null}
      <Text style={[styles.buttonLabel, filled && styles.onGradient, { color: labelColor }]}>{label}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  strong: { fontFamily: fonts.bold },
  screen: { paddingHorizontal: 16, gap: 16, flexGrow: 1 },
  heading: { gap: 8, paddingBottom: 4 },
  title: { fontSize: 30, lineHeight: 38, letterSpacing: -0.5, fontFamily: fonts.extraBold },
  card: { borderWidth: 1, borderRadius: radius.card, padding: 18, gap: 14 },
  cardTitle: { fontSize: 18, lineHeight: 24, fontFamily: fonts.semiBold },
  body: { fontSize: 16, lineHeight: 24, fontFamily: fonts.regular },
  button: {
    minHeight: 50,
    borderRadius: 25,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: { borderWidth: 0, backgroundImage: brand.gradient, boxShadow: '0px 6px 18px rgba(135, 62, 255, 0.35)' },
  buttonLabel: { fontSize: 16, lineHeight: 22, fontFamily: fonts.bold, flexShrink: 1, textAlign: 'center' },
  /** Garde le blanc lisible sur la partie orange. */
  onGradient: { textShadowColor: 'rgba(40, 8, 70, 0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});
