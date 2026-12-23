import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { brand, useTheme } from './theme';

/** Symbole officiel, sans son nom. */
export function LogoMark({ size }: { size: number }) {
  return <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size }} contentFit="contain" accessible={false} />;
}

/** Logo officiel complet, sur son fond d'origine. */
export function LogoPlate() {
  return (
    <Image
      source={require('@/assets/images/logo-full.jpg')}
      style={styles.plate}
      contentFit="contain"
      accessibilityLabel="Bulléo, ma collection, ma passion"
    />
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
  plate: { width: '100%', aspectRatio: 733 / 594, borderRadius: 14 },
  hexagons: { position: 'absolute', top: -30, right: -90, width: 300, height: 300, opacity: 0.12 },
  rule: { width: 44, height: 4, borderRadius: 2, backgroundImage: brand.gradient },
  empty: { gap: 16, paddingTop: 24 },
  emptyMark: { alignItems: 'center', paddingVertical: 12 },
});
