import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoverImage } from '@/components/CoverImage';
import { radius } from '@/components/theme';
import { amazonCovers } from '@/services/lookup/amazonCover';
import type { SearchResult } from '@/services/lookup/textSearch';

/** Adresses de la petite couverture d'une œuvre trouvée en ligne, par préférence. */
export const thumbnailUrls = ({ isbn, coverUrls }: Pick<SearchResult, 'isbn' | 'coverUrls'>) => [
  ...coverUrls.map((url) => url.replace('-L.jpg', '-M.jpg')), ...amazonCovers(isbn),
];

/** Petite couverture lue sur internet, sans être enregistrée : la première adresse qui donne une vraie image. */
export function RemoteCover({ urls, width }: { urls: string[]; width: number }) {
  const [index, setIndex] = useState(0);
  const url = urls[index];
  if (!url) return <CoverImage cover={null} title="" style={{ width }} />;
  const next = () => setIndex((current) => (current === index ? current + 1 : current));
  return (
    <View style={{ width, height: width / 0.72 }}>
      <Image
        source={url}
        style={styles.image}
        contentFit="contain"
        accessible={false}
        onError={next}
        // Certains sites répondent par une image d'un pixel quand ils n'ont rien.
        onLoad={({ source }) => source.width <= 1 && next()}
      />
    </View>
  );
}

const styles = StyleSheet.create({ image: { flex: 1, borderRadius: radius.cover } });
