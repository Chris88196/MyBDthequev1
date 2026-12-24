import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, Field } from '@/components/form';
import { Body, Button, Card, Screen } from '@/components/ui';
import { parseIsbn } from '@/services/isbn/isbn';
import { searchWords } from '@/services/lookup/textSearch';
import { readCoverFromCamera } from '@/services/ocr/coverPhoto';
import { readIsbnFromCamera } from '@/services/ocr/isbnPhoto';
import { errorMessage } from '@/utils/errors';

export default function AddScreen() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [reading, setReading] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [words, setWords] = useState('');
  const [wordsError, setWordsError] = useState<string>();
  const open = (isbn: string) => {
    setText('');
    setError(undefined);
    router.push({ pathname: '/books/new', params: { isbn } });
  };
  const photograph = async () => {
    setPhotoError(undefined);
    setError(undefined);
    try {
      const photo = await readIsbnFromCamera(() => setReading(true));
      if (photo.kind === 'found') open(photo.isbn);
      if (photo.kind === 'unreadable') {
        if (photo.doubtful) {
          setText(photo.doubtful);
          setError('Numéro mal lu : comparez-le au livre, corrigez-le, puis touchez Rechercher.');
        } else setPhotoError('Aucun ISBN lu. Reculez à une vingtaine de centimètres et touchez le numéro à l’écran pour le rendre net, ou tapez-le.');
      }
    } catch (cause) {
      setPhotoError(errorMessage(cause));
    } finally {
      setReading(false);
    }
  };
  const search = () => {
    // Le pavé numérique n'a pas de X, dernier caractère de certains ISBN anciens.
    const isbn = parseIsbn(text) ?? parseIsbn(`${text}X`);
    if (!isbn) return setError('ISBN incorrect : vérifiez les chiffres.');
    open(isbn);
  };
  const [lines, setLines] = useState<string[]>([]);
  const [readingCover, setReadingCover] = useState(false);
  const photographCover = async () => {
    setWordsError(undefined);
    try {
      const cover = await readCoverFromCamera(() => setReadingCover(true));
      if (!cover) return;
      setLines(cover.lines);
      if (cover.lines.length) setWords(cover.chosen.join(' '));
      else setWordsError('Aucun texte lu sur la couverture. Reprenez la photo de face, sans reflet, ou tapez le titre.');
    } catch (cause) {
      setWordsError(errorMessage(cause));
    } finally {
      setReadingCover(false);
    }
  };
  /** Ajoute ou retire une ligne lue, sans toucher au reste de la saisie. */
  const toggleLine = (line: string) => {
    setWordsError(undefined);
    setWords(words.includes(line) ? words.replace(line, ' ').replace(/\s+/g, ' ').trim() : `${words} ${line}`.trim());
  };
  const searchText = () => {
    if (!searchWords(words).length) return setWordsError('Tapez un titre ou un auteur.');
    router.push({ pathname: '/search', params: { text: words.trim() } });
  };
  return (
    <Screen title="Ajouter">
      <Card title="Avec l’ISBN">
        <Body tone="muted">Le numéro près du code-barres, au dos du livre. La photo est effacée après la lecture.</Body>
        <Button label={reading ? 'Lecture en cours…' : 'Photographier l’ISBN'} busy={reading} onPress={photograph} />
        {photoError ? <Body tone="danger">{photoError}</Body> : null}
        <Field
          label="Ou tapez l’ISBN (sans le X final)"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(undefined);
          }}
          keyboardType="number-pad"
          autoCapitalize="characters"
          error={error}
        />
        <Button label="Rechercher" selected={false} onPress={search} />
      </Card>
      <Card title="Par titre ou auteur">
        <Field
          label="Titre, série, auteur ou tome"
          placeholder="Par exemple : blacksad 3"
          value={words}
          onChangeText={(value) => {
            setWords(value);
            setWordsError(undefined);
          }}
          returnKeyType="search"
          onSubmitEditing={searchText}
          error={wordsError}
        />
        {lines.length ? (
          <>
            <Body tone="muted">Texte lu sur la couverture : touchez pour ajouter ou retirer. Corrigez les fautes de lecture dans le champ.</Body>
            <View style={styles.lines}>
              {lines.map((line) => (
                <Chip key={line} label={line} selected={words.includes(line)} onPress={() => toggleLine(line)} />
              ))}
            </View>
          </>
        ) : null}
        <Button label="Chercher sur internet" onPress={searchText} />
        <Button
          label={readingCover ? 'Lecture en cours…' : 'Photographier la couverture'}
          selected={false}
          busy={readingCover}
          onPress={photographCover}
        />
      </Card>
      <Button label="Saisir à la main" selected={false} onPress={() => router.push('/books/new')} />
    </Screen>
  );
}

const styles = StyleSheet.create({ lines: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
