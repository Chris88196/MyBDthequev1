import { useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';

import { radius, useTheme } from './theme';
import { Touchable } from './Touchable';
import { Body } from './ui';

interface Props<T extends string> {
  accessibilityLabel: string;
  choices: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Contenu du bouton qui ouvre le menu. */
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const MARGIN = 16;

/** Bouton ouvrant un menu juste dessous. Toucher à côté le referme. */
export function Dropdown<T extends string>({ accessibilityLabel, choices, value, onChange, children, style }: Props<T>) {
  const theme = useTheme();
  const window = useWindowDimensions();
  const trigger = useRef<ViewInstance>(null);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(0);
  const show = () => {
    trigger.current?.measureInWindow((_x, y, _width, height) => setTop(y + height + 6));
    setOpen(true);
  };
  const close = () => setOpen(false);
  return (
    <View ref={trigger} collapsable={false}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}
        onPress={show}
        style={style}>
        {children}
      </Touchable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <Pressable accessibilityLabel="Fermer le menu" onPress={close} style={[StyleSheet.absoluteFill, styles.veil]} />
        <View
          style={[
            styles.menu,
            { top, maxHeight: window.height * 0.6, backgroundColor: theme.surface, borderColor: theme.border, boxShadow: `0px 8px 24px ${theme.shadow}` },
          ]}>
          <ScrollView>
            {choices.map((choice) => (
              <Touchable
                key={choice.value}
                accessibilityRole="menuitem"
                accessibilityLabel={choice.label}
                accessibilityState={{ selected: choice.value === value }}
                onPress={() => {
                  close();
                  onChange(choice.value);
                }}
                style={[styles.item, choice.value === value && { backgroundColor: theme.accentSoft }]}>
                <Body strong={choice.value === value}>{choice.label}</Body>
              </Touchable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: 'rgba(0, 0, 0, 0.35)' },
  menu: { position: 'absolute', left: MARGIN, right: MARGIN, borderRadius: radius.card, borderWidth: 1, overflow: 'hidden' },
  item: { minHeight: 50, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10 },
});
