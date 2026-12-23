import { useRouter } from 'expo-router';

import { Body, Button, Card, Screen } from '@/components/ui';

export default function AddScreen() {
  const router = useRouter();
  return (
    <Screen title="Ajouter">
      <Card title="À la main">
        <Body>Album, manga, roman ou autre livre. Seul le titre est obligatoire.</Body>
        <Button label="Saisir une fiche" onPress={() => router.push('/editions/new')} />
      </Card>
      <Body tone="muted">Le scan d’ISBN, la reconnaissance de couverture et la recherche en ligne viendront ensuite.</Body>
    </Screen>
  );
}
