import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Body, Button, Card } from '@/components/ui';
import { takePhoto } from '@/services/images/camera';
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
  const [error, setError] = useState<string | null>(null);
  const uri = change.kind === 'replace' ? change.uri : change.kind === 'keep' && current ? images.uri(current) : null;

  const pick = async (source: 'camera' | 'library') => {
    setError(null);
    try {
      const picked =
        source === 'camera'
          ? await takePhoto()
          : (await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] })).assets?.[0]?.uri;
      if (picked) onChange({ kind: 'replace', uri: picked });
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <Card title="Photo de couverture (facultative)">
      {uri ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel="Agrandir la couverture"
          onPress={() => router.push({ pathname: '/cover', params: { uri } })}>
          <Image source={uri} style={styles.preview} contentFit="contain" accessible={false} />
        </Pressable>
      ) : null}
      <Button label={uri ? 'Reprendre une photo' : 'Prendre une photo'} selected={false} onPress={() => pick('camera')} />
      <Button label="Choisir une image" selected={false} onPress={() => pick('library')} />
      {uri ? <Button label="Retirer la couverture" selected={false} onPress={() => onChange({ kind: 'remove' })} /> : null}
      {error ? <Body tone="danger">{error}</Body> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ preview: { height: 220 } });
