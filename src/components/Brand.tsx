import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { brand, fonts, useTheme } from './theme';

/** Symbole officiel, sans son nom. */
export function LogoMark({ size }: { size: number }) {
  return <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}

/**
 * Logo complet, posé directement sur le fond de l'écran : le nom est foncé en thème clair. Remplit son parent.
 * `compact` : nom moins large, pour laisser sa place au symbole quand la hauteur manque.
 */
export function Logo({ compact = false }: { compact?: boolean }) {
  const theme = useTheme();
  const rule = [styles.sloganRule, { backgroundColor: theme.accent }];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Bulléo, mes collections à lire" style={styles.logo}>
      <Image source={require('@/assets/images/logo-mark.png')} style={styles.logoMark} contentFit="contain" accessible={false} />
      <Image
        source={theme.dark ? require('@/assets/images/logo-word.png') : require('@/assets/images/logo-word-light.png')}
        style={[styles.logoWord, compact && styles.compactWord]}
        contentFit="contain"
        accessible={false}
      />
      <View style={styles.sloganRow}>
        <View style={rule} />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={[styles.slogan, { color: theme.accent }]}>
          MES COLLECTIONS À LIRE
        </Text>
        <View style={rule} />
      </View>
    </View>
  );
}

/** Fond des écrans : halos du logo et contours d'hexagones, immobiles derrière le contenu. */
export function Backdrop() {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: theme.background,
          backgroundImage:
            `radial-gradient(circle 340px at 0% 0%, ${theme.halo} 0%, transparent 100%), ` +
            `radial-gradient(circle 300px at 100% 12%, ${theme.haloWarm} 0%, transparent 100%)`,
        },
      ]}>
      <Image source={require('@/assets/images/hexagons.png')} tintColor={theme.accent} style={styles.hexagons} accessible={false} />
    </View>
  );
}

/** Filet dégradé sous les titres. */
export function Rule() {
  return <View style={styles.rule} />;
}

/** Écran sans contenu : le livre ouvert du logo accompagne le message. */
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMark}>
        <LogoMark size={96} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { flex: 1, gap: 6, justifyContent: 'center', alignItems: 'center' },
  logoMark: { width: '62%', aspectRatio: 478 / 480, flexShrink: 1 },
  logoWord: { width: '72%', aspectRatio: 570 / 141, flexShrink: 0 },
  compactWord: { width: '52%' },
  sloganRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  sloganRule: { width: 28, height: 1.5, opacity: 0.7 },
  slogan: { flexShrink: 1, fontSize: 14, lineHeight: 20, letterSpacing: 3, fontFamily: fonts.semiBold },
  hexagons: { position: 'absolute', top: -30, right: -90, width: 300, height: 300, opacity: 0.12 },
  rule: { width: 44, height: 4, borderRadius: 2, backgroundImage: brand.gradient },
  empty: { gap: 16, paddingTop: 24 },
  emptyMark: { alignItems: 'center', paddingVertical: 12 },
});
