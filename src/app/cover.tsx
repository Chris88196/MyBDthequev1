import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

/** Couverture en plein écran ; un appui, ou le bouton retour, revient à l'écran précédent. */
export default function CoverScreen() {
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const router = useRouter();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Fermer la couverture" onPress={() => router.back()} style={styles.screen}>
      <Image source={uri} style={styles.image} contentFit="contain" accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: 'black' }, image: { flex: 1 } });
