import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from './theme';

export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.fill, { backgroundColor: theme.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.screen,
          { paddingTop: title ? insets.top + 16 : 16, paddingBottom: insets.bottom + 32 },
        ]}>
        {title ? (
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
        ) : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text accessibilityRole="header" style={[styles.cardTitle, { color: theme.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

interface BodyProps {
  children: ReactNode;
  tone?: 'default' | 'muted' | 'danger';
  strong?: boolean;
}

export function Body({ children, tone = 'default', strong = false }: BodyProps) {
  const theme = useTheme();
  const color = { default: theme.text, muted: theme.textMuted, danger: theme.danger }[tone];
  return <Text style={[styles.body, strong && styles.strong, { color }]}>{children}</Text>;
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  selected?: boolean;
  tone?: 'primary' | 'danger';
}

export function Button({ label, onPress, busy = false, disabled = false, selected, tone = 'primary' }: ButtonProps) {
  const theme = useTheme();
  const filled = selected !== false;
  const inactive = busy || disabled;
  const accent = tone === 'danger' ? theme.danger : theme.primary;
  const labelColor = filled ? theme.onPrimary : accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: inactive, selected }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: filled ? accent : 'transparent',
          borderColor: accent,
          opacity: pressed || inactive ? 0.6 : 1,
        },
      ]}>
      {busy ? <ActivityIndicator color={labelColor} /> : null}
      <Text style={[styles.buttonLabel, { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  strong: { fontWeight: '700' },
  screen: { paddingHorizontal: 16, gap: 16, flexGrow: 1 },
  title: { fontSize: 28, fontWeight: '700' },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 12 },
  cardTitle: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23 },
  button: {
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 10,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { fontSize: 16, fontWeight: '600', flexShrink: 1, textAlign: 'center' },
});
