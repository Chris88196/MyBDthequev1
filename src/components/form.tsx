import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from './theme';

interface FieldProps extends Pick<TextInputProps, 'multiline' | 'keyboardType' | 'autoCapitalize' | 'placeholder' | 'onBlur'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  /** Noms déjà enregistrés à proposer pendant la frappe. */
  suggest?: (text: string) => Promise<string[]>;
}

export function Field({ label, value, onChangeText, error, suggest, onBlur, ...input }: FieldProps) {
  const theme = useTheme();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const change = (text: string) => {
    onChangeText(text);
    // Une aide à la saisie qui échoue ne doit pas gêner la frappe.
    suggest?.(text).then(setSuggestions, () => setSuggestions([]));
  };
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        value={value}
        onChangeText={change}
        onBlur={onBlur}
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          input.multiline && styles.multiline,
          { color: theme.text, backgroundColor: theme.background, borderColor: error ? theme.danger : theme.border },
        ]}
        {...input}
      />
      {suggestions.length > 0 ? (
        <View style={styles.chips}>
          {suggestions.map((name) => (
            <Chip
              key={name}
              label={name}
              onPress={() => {
                onChangeText(name);
                setSuggestions([]);
              }}
            />
          ))}
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: theme.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function Chip(props: { label: string; selected?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      hitSlop={4}
      style={[
        styles.chip,
        { borderColor: theme.primary, backgroundColor: props.selected ? theme.primary : 'transparent' },
      ]}>
      <Text style={[styles.chipLabel, { color: props.selected ? theme.onPrimary : theme.primary }]}>{props.label}</Text>
    </Pressable>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T | null;
  onChange: (value: T) => void;
  /** Un second appui sur l'option choisie l'efface. */
  onClear?: () => void;
}

export function Choice<T extends string>({ label, options, value, onChange, onClear }: ChoiceProps<T>) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <View style={styles.chips}>
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <Chip
            key={key}
            label={text}
            accessibilityLabel={`${label} : ${text}`}
            selected={key === value}
            onPress={() => (key === value && onClear ? onClear() : onChange(key))}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '600' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  error: { fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center' },
  chipLabel: { fontSize: 15 },
});
