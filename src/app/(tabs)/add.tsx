import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Field } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { parseIsbn } from '@/services/isbn/isbn';

export default function AddScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const search = () => {
    // Le pavé numérique n'a pas de X, dernier caractère de certains ISBN anciens.
    const isbn = parseIsbn(text) ?? parseIsbn(`${text}X`);
    if (!isbn) return setError('ISBN incorrect : vérifiez les chiffres.');
    setText('');
    router.push({ pathname: '/books/new', params: { isbn } });
  };
  return (
    <Screen title="Ajouter">
      <Card title="Avec l’ISBN">
        <Body tone="muted">Le numéro près du code-barres, au dos du livre. S’il finit par X, ne tapez pas le X.</Body>
        <Field
          label="ISBN"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(undefined);
          }}
          keyboardType="number-pad"
          autoCapitalize="characters"
          error={error}
        />
        <Button label="Rechercher" onPress={search} />
      </Card>
      <Button label="Saisir à la main" selected={false} onPress={() => router.push('/books/new')} />
    </Screen>
  );
}
