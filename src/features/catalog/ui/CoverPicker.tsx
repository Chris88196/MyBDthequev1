import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { IconButton } from '@/components/IconButton';
import { useTheme } from '@/components/theme';
import { Touchable } from '@/components/Touchable';
import { Body, Card } from '@/components/ui';
import { pickImage, takePhoto } from '@/services/images/camera';
import type { CoverChange, ImageRef } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

interface Props {
  current: ImageRef | null;
  change: CoverChange;
  onChange: (change: CoverChange) => void;
}

export function CoverPicker({ current, change, onChange }: Props) {
  const { images } = useContainer();
  const router = useRouter();
  const theme = useTheme();
  const [error, setError] = useState<string | null>(null);
  const uri = change.kind === 'replace' ? change.uri : change.kind === 'keep' && current ? images.uri(current) : null;

  const pick = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      const picked = await (source === 'camera' ? takePhoto() : pickImage());
      if (picked) onChange({ kind: 'replace', uri: picked });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <Card title="Photo de couverture">
      <View style={styles.row}>
        {/* Aussi large que les boutons : l'image reste au centre. */}
        <View style={styles.side} />
        {uri ? (
          <Touchable
            accessibilityRole="imagebutton"
            accessibilityLabel="Agrandir la couverture"
            onPress={() => router.push({ pathname: '/cover', params: { uri } })}>
            <Image source={uri} style={styles.preview} contentFit="contain" accessible={false} />
          </Touchable>
        ) : (
          <View style={[styles.preview, styles.empty, { borderColor: theme.border, backgroundColor: theme.field }]}>
            <SymbolView name={{ ios: 'photo', android: 'image' }} size={36} tintColor={theme.textFaint} />
          </View>
        )}
        <View style={[styles.side, styles.actions]}>
          <IconButton icon={{ ios: 'camera', android: 'photo_camera' }} label="Photographier" onPress={() => pick('camera')} />
          <IconButton icon={{ ios: 'photo.on.rectangle', android: 'photo_library' }} label="Choisir une image" onPress={() => pick('library')} />
          {uri ? <IconButton icon={{ ios: 'trash', android: 'delete' }} label="Retirer" onPress={() => onChange({ kind: 'remove' })} /> : null}
        </View>
      </View>
      {error ? <Body tone="danger">{error}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  side: { flex: 1 },
  preview: { width: 120, height: 170, borderRadius: 8 },
  empty: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 14, alignItems: 'flex-end', justifyContent: 'center' },
});
