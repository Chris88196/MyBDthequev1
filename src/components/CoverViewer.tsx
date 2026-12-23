import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import type { ImageRef } from '@/types/catalog';

/** Couverture en plein écran ; un appui, ou le bouton retour, la referme. */
export function CoverViewer({ cover, onClose }: { cover: ImageRef; onClose: () => void }) {
  const { images } = useContainer();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel="Fermer la couverture" onPress={onClose} style={styles.screen}>
        <Image source={images.uri(cover)} style={styles.image} contentFit="contain" accessible={false} />
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: 'black' }, image: { flex: 1 } });
