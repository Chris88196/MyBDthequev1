import { useLocalSearchParams } from 'expo-router';

import { useContainer } from '@/bootstrap/AppProvider';
import { CopyEditor } from '@/features/catalog/ui/CopyEditor';

export default function NewCopyScreen() {
  const { editionId } = useLocalSearchParams<{ editionId: string }>();
  const { catalog } = useContainer();
  return <CopyEditor copy={null} save={(input) => catalog.addCopy(editionId, input)} />;
}
