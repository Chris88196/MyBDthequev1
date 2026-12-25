import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent, type ViewInstance } from 'react-native';

import type { IndexEntry } from './listRows';
import { brand, fonts, useTheme } from './theme';

/** Barre d'accès rapide : toucher un repère, ou glisser le doigt, mène à sa section. */
export function IndexBar({ entries, onSelect }: { entries: IndexEntry[]; onSelect: (target: string) => void }) {
  const theme = useTheme();
  const bar = useRef<ViewInstance>(null);
  /** Place de la barre à l'écran. */
  const place = useRef({ top: 0, height: 0 });
  const measure = () => bar.current?.measureInWindow((_x, top, _width, height) => (place.current = { top, height }));
  const [active, setActive] = useState<IndexEntry | null>(null);

  const entryAt = ({ nativeEvent }: GestureResponderEvent): IndexEntry | null => {
    const { top, height } = place.current;
    if (!height) return null;
    const index = Math.floor(((nativeEvent.pageY - top) / height) * entries.length);
    return entries[Math.min(Math.max(0, index), entries.length - 1)] ?? null;
  };
  return (
    <View style={styles.frame} pointerEvents="box-none">
      {active ? (
        <View pointerEvents="none" style={[styles.bubble, { opacity: active.target ? 1 : 0.5 }]}>
          <Text style={styles.bubbleText}>{active.label}</Text>
        </View>
      ) : null}
      <View
        style={styles.bar}
        ref={bar}
        onLayout={measure}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => setActive(entryAt(event))}
        onResponderMove={(event) => setActive(entryAt(event))}
        onResponderRelease={(event) => {
          const target = entryAt(event)?.target;
          setActive(null);
          if (target) onSelect(target);
        }}
        onResponderTerminate={() => setActive(null)}>
        {entries.map(({ label, target }) => (
          <View
            key={label}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Aller à ${label === '#' ? 'chiffres' : label}`}
            accessibilityState={{ disabled: !target }}
            accessibilityActions={target ? [{ name: 'activate' }] : []}
            onAccessibilityAction={() => target && onSelect(target)}
            style={styles.entry}>
            <Text allowFontScaling={false} style={[styles.label, { color: target ? theme.accent : theme.textFaint, opacity: target ? 1 : 0.45 }]}>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export const INDEX_BAR_WIDTH = 30;

const styles = StyleSheet.create({
  frame: { position: 'absolute', top: 4, bottom: 4, right: 0, width: INDEX_BAR_WIDTH },
  bar: { flex: 1, maxHeight: 620 },
  entry: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 13, fontFamily: fonts.bold },
  bubble: {
    position: 'absolute', right: INDEX_BAR_WIDTH + 12, top: '35%', minWidth: 72, height: 72, paddingHorizontal: 12, borderRadius: 36, zIndex: 1,
    alignItems: 'center', justifyContent: 'center', backgroundColor: brand.violet,
  },
  bubbleText: { color: brand.onBrand, fontSize: 30, fontFamily: fonts.extraBold },
});
