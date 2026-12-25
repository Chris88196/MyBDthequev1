import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { brand, fonts, radius, useTheme } from './theme';
import { Touchable } from './Touchable';

export interface FieldProps extends Pick<TextInputProps, 'multiline' | 'keyboardType' | 'autoCapitalize' | 'placeholder' | 'onBlur' | 'returnKeyType' | 'onSubmitEditing'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  /** Noms déjà enregistrés à proposer pendant la frappe. */
  suggest?: (text: string) => Promise<string[]>;
  /** Bouton à droite de la saisie. */
  action?: ReactNode;
}

export function Field({ label, value, onChangeText, error, suggest, action, onBlur, ...input }: FieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const change = (text: string) => {
    onChangeText(text);
    // Une aide à la saisie qui échoue ne doit pas gêner la frappe.
    suggest?.(text).then(setSuggestions, () => setSuggestions([]));
  };
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={error}
          value={value}
          onChangeText={change}
          onFocus={() => setFocused(true)}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={theme.textFaint}
          selectionColor={theme.accent}
          style={[
            styles.input,
            input.multiline && styles.multiline,
            { color: theme.text, backgroundColor: theme.field, borderColor: error ? theme.danger : focused ? theme.accent : theme.border },
          ]}
          {...input}
        />
        {action}
      </View>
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

/** Un choix parmi quelques-uns. */
export function ChoiceField(props: {
  label: string;
  choices: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  /** Sur une seule ligne, à faire défiler. */
  singleLine?: boolean;
  /** Sur une seule ligne, tous de la même largeur : pour quelques mots courts. */
  equal?: boolean;
}) {
  const theme = useTheme();
  const line = useRef<ScrollViewInstance>(null);
  const chips = props.choices.map(({ value, label }) => (
    <View
      key={value}
      style={props.equal && styles.equal}
      // Le choix retenu peut être hors de l'écran à l'ouverture.
      onLayout={({ nativeEvent: { layout } }) => {
        if (props.singleLine && value === props.value) line.current?.scrollTo({ x: Math.max(0, layout.x - 24), animated: false });
      }}>
      <Chip
        label={label}
        accessibilityLabel={`${props.label} : ${label}`}
        selected={value === props.value}
        onPress={() => props.onChange(value)}
      />
    </View>
  ));
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{props.label}</Text>
      {props.singleLine ? (
        <ScrollView ref={line} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.line}>
          {chips}
        </ScrollView>
      ) : (
        <View style={props.equal ? styles.row : styles.chips}>{chips}</View>
      )}
    </View>
  );
}

export function Chip(props: { label: string; selected?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  const theme = useTheme();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      hitSlop={4}
      style={[
        styles.chip,
        {
          borderColor: props.selected ? brand.violet : theme.border,
          backgroundColor: props.selected ? brand.violet : theme.surfaceAlt,
        },
      ]}>
      <Text style={[styles.chipLabel, { color: props.selected ? brand.onBrand : theme.text }]}>{props.label}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 15, fontFamily: fonts.semiBold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1, minHeight: 50, borderWidth: 1, borderRadius: radius.field, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontFamily: fonts.regular,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  error: { fontSize: 14, fontFamily: fonts.regular },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  line: { gap: 8, paddingRight: 16 },
  chip: { minHeight: 40, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center' },
  equal: { flex: 1 },
  chipLabel: { textAlign: 'center', fontSize: 15, fontFamily: fonts.semiBold },
});
