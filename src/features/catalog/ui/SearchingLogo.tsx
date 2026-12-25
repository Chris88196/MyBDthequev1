import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { LogoMark } from '@/components/Brand';
import { Body } from '@/components/ui';

const BEAT = {
  animationName: {
    '0%': { transform: [{ scale: 0.85 }, { rotate: '-8deg' }], opacity: 0.6 },
    '50%': { transform: [{ scale: 1.08 }, { rotate: '8deg' }], opacity: 1 },
    '100%': { transform: [{ scale: 0.85 }, { rotate: '-8deg' }], opacity: 0.6 },
  },
  animationDuration: 1400,
  animationIterationCount: 'infinite' as const,
  animationTimingFunction: 'ease-in-out' as const,
};

/** Signale que la fiche est cherchée sur internet. Le logo reste immobile si le téléphone réduit les animations. */
export function SearchingLogo() {
  const reduced = useReducedMotion();
  return (
    <View accessibilityLiveRegion="polite" style={styles.frame}>
      <Animated.View style={reduced ? undefined : BEAT}>
        <LogoMark size={84} />
      </Animated.View>
      <Body strong>Recherche de la fiche en cours…</Body>
    </View>
  );
}

const styles = StyleSheet.create({ frame: { alignItems: 'center', gap: 14, paddingVertical: 12 } });
