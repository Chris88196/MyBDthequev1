import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Body, Button, Card } from '@/components/ui';
import type { CoverChange, ImageRef } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

interface Props {
  current: ImageRef | null;
  change: CoverChange;
  onChange: (change: CoverChange) => void;
}

export function CoverPicker({ current, change, onChange }: Props) {
  const { images } = useContainer();
  const [error, setError] = useState<string | null>(null);
  const uri = change.kind === 'replace' ? change.uri : change.kind === 'keep' && current ? images.uri(current) : null;

  const pick = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError("L'accès à l'appareil photo est refusé. Autorisez-le dans les réglages du téléphone.");
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      const asset = result.assets?.[0];
      if (asset) onChange({ kind: 'replace', uri: asset.uri });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <Card title="Photo de couverture (facultative)">
      {uri ? <Image source={uri} style={styles.preview} contentFit="contain" accessibilityLabel="Couverture choisie" /> : null}
      <Button label={uri ? 'Reprendre une photo' : 'Prendre une photo'} selected={false} onPress={() => pick('camera')} />
      <Button label="Choisir une image" selected={false} onPress={() => pick('library')} />
      {uri ? <Button label="Retirer la couverture" selected={false} onPress={() => onChange({ kind: 'remove' })} /> : null}
      {error ? <Body tone="danger">{error}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ preview: { height: 220 } });
