import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, Text } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { LoadOnce } from '@/components/LoadOnce';
import { useTheme } from '@/components/theme';
import { CopyEditor } from '@/features/catalog/ui/CopyEditor';
import { errorMessage } from '@/utils/errors';

export default function EditCopyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog } = useContainer();
  const router = useRouter();
  const theme = useTheme();

  const remove = () =>
    Alert.alert('Supprimer cet exemplaire ?', 'La fiche de l’édition est conservée.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          catalog.deleteCopy(id).then(
            () => router.back(),
            (cause) => Alert.alert('Suppression impossible', errorMessage(cause)),
          ),
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={remove}>
              <Text style={{ color: theme.danger, fontSize: 16 }}>Supprimer</Text>
            </Pressable>
          ),
        }}
      />
      <LoadOnce load={() => catalog.getCopy(id)}>
        {(copy) => <CopyEditor copy={copy} save={(input) => catalog.updateCopy(id, input)} />}
      </LoadOnce>
    </>
  );
}
