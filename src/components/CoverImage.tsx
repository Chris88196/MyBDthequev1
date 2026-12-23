import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import type { ImageRef } from '@/types/catalog';

import { useTheme } from './theme';

interface Props {
  cover: ImageRef | null;
  title: string;
  /** `full` pour la fiche, `thumbnail` pour les listes. */
  size?: 'thumbnail' | 'full';
  style?: StyleProp<ViewStyle>;
}

/** Couverture, ou titre sur fond uni si elle est absente ou illisible. */
export function CoverImage({ cover, title, size = 'thumbnail', style }: Props) {
  const theme = useTheme();
  const { images } = useContainer();
  const [thumbnail, setThumbnail] = useState<{ id: string; uri: string | null } | null>(null);

  useEffect(() => {
    if (!cover || size === 'full') return;
    let active = true;
    images.thumbnailUri(cover).then(
      (uri) => active && setThumbnail({ id: cover.id, uri }),
      () => active && setThumbnail({ id: cover.id, uri: null }),
    );
    return () => {
      active = false;
    };
  }, [cover, images, size]);

  const uri = !cover ? null : size === 'full' ? images.uri(cover) : thumbnail?.id === cover.id ? thumbnail.uri : null;
  return (
    <View style={[styles.frame, { backgroundColor: theme.border }, style]}>
      {uri ? (
        <Image source={uri} recyclingKey={cover?.id} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      ) : (
        <Text numberOfLines={4} accessible={false} style={[styles.placeholder, { color: theme.text }]}>
          {title}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { aspectRatio: 0.72, borderRadius: 8, overflow: 'hidden', justifyContent: 'center' },
  placeholder: { textAlign: 'center', padding: 8, fontSize: 14, fontWeight: '600' },
});
