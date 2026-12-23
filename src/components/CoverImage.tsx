import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import type { ImageRef } from '@/types/catalog';

import { LogoMark } from './Brand';
import { fonts, radius, useTheme } from './theme';

interface Props {
  cover: ImageRef | null;
  title: string;
  /** `full` pour la fiche, `thumbnail` pour les listes. */
  size?: 'thumbnail' | 'full';
  style?: StyleProp<ViewStyle>;
}

/** Largeur / hauteur de l'emplacement, commun à toutes les couvertures pour garder des lignes régulières. */
const FRAME_RATIO = 0.72;

/** Couverture entière, à ses proportions, ou titre sur fond uni si elle est absente ou illisible. */
export function CoverImage({ cover, title, size = 'thumbnail', style }: Props) {
  const theme = useTheme();
  const { images } = useContainer();
  const [thumbnail, setThumbnail] = useState<{ id: string; uri: string | null } | null>(null);
  const [ratio, setRatio] = useState(FRAME_RATIO);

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
    <View style={[styles.frame, style]}>
      {uri ? (
        <View
          style={[
            styles.cover,
            // Une image plus large que l'emplacement le remplit en largeur, une plus étroite en hauteur.
            ratio >= FRAME_RATIO ? { width: '100%' } : { height: '100%' },
            { aspectRatio: ratio, backgroundColor: theme.surfaceAlt, boxShadow: `0px 4px 10px ${theme.shadow}` },
          ]}>
          <Image
            source={uri}
            recyclingKey={cover?.id}
            style={styles.image}
            contentFit="contain"
            onLoad={({ source }) => {
              if (source.width > 0 && source.height > 0) setRatio(source.width / source.height);
            }}
            accessible={false}
          />
        </View>
      ) : (
        <View
          style={[
            styles.missing,
            {
              backgroundColor: theme.surface,
              backgroundImage: `linear-gradient(160deg, ${theme.surfaceAlt} 0%, ${theme.surface} 100%)`,
              borderColor: theme.border,
            },
          ]}>
          {title ? (
            <Text numberOfLines={4} accessible={false} style={[styles.placeholder, { color: theme.textMuted }]}>
              {title}
            </Text>
          ) : (
            <View style={styles.faded}>
              <LogoMark size={28} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { aspectRatio: FRAME_RATIO, justifyContent: 'flex-end', alignItems: 'center' },
  cover: { borderRadius: radius.cover },
  image: { flex: 1, borderRadius: radius.cover },
  missing: {
    width: '100%', height: '100%', borderRadius: radius.cover, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  placeholder: { textAlign: 'center', padding: 8, fontSize: 14, lineHeight: 19, fontFamily: fonts.semiBold },
  faded: { opacity: 0.45 },
});
