import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { brand, fonts, useTheme } from './theme';

/** Symbole officiel, sans son nom. */
export function LogoMark({ size }: { size: number }) {
  return <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}

/** Logo officiel complet, sur fond `brand.night`. Remplit son parent ; le slogan est un vrai texte, net à toute taille. */
export function Logo() {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Bulléo, mes collections à lire" style={styles.logo}>
      <Image source={require('@/assets/images/logo-name.png')} style={styles.logoImage} contentFit="contain" accessible={false} />
      <View style={styles.sloganRow}>
        <View style={styles.sloganRule} />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.slogan}>
          MES COLLECTIONS À LIRE
        </Text>
        <View style={styles.sloganRule} />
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
  logo: { flex: 1, gap: 8, justifyContent: 'center' },
  /** Proportions de l'image : le slogan reste juste dessous. */
  logoImage: { width: '100%', aspectRatio: 733 / 545, flexShrink: 1 },
  sloganRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  sloganRule: { width: 28, height: 1.5, backgroundColor: brand.slogan, opacity: 0.7 },
  slogan: { flexShrink: 1, color: brand.slogan, fontSize: 14, lineHeight: 20, letterSpacing: 3, fontFamily: fonts.semiBold },
  hexagons: { position: 'absolute', top: -30, right: -90, width: 300, height: 300, opacity: 0.12 },
  rule: { width: 44, height: 4, borderRadius: 2, backgroundImage: brand.gradient },
  empty: { gap: 16, paddingTop: 24 },
  emptyMark: { alignItems: 'center', paddingVertical: 12 },
});
