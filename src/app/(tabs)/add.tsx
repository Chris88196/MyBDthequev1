import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { useContainer } from '@/bootstrap/AppProvider';
import { Chip, Field } from '@/components/form';
import { IconButton } from '@/components/IconButton';
import { Body, Card } from '@/components/ui';
import { takeAddRequest } from '@/features/catalog/addRequest';
import { emptyBook } from '@/features/catalog/schemas';
import { BookForm } from '@/features/catalog/ui/BookForm';
import { CollectionHeader } from '@/features/collections/CollectionHeader';
import { useCollectionId } from '@/features/collections/CurrentCollection';
import { parseIsbn } from '@/services/isbn/isbn';
import { searchWords } from '@/services/lookup/textSearch';
import { readCoverFromCamera } from '@/services/ocr/coverPhoto';
import { readIsbnFromCamera } from '@/services/ocr/isbnPhoto';
import type { BookInput, CoverChange, KnownBook } from '@/types/catalog';
import { errorMessage } from '@/utils/errors';

/** Une fiche libre, que la recherche du haut remplit si l'on veut. Elle repart à zéro après chaque enregistrement. */
export default function AddScreen() {
  const [round, setRound] = useState(0);
  return <AddForm key={round} onDone={() => setRound(round + 1)} />;
}

function AddForm({ onDone }: { onDone: () => void }) {
  const { catalog } = useContainer();
  const collectionId = useCollectionId();
  const router = useRouter();
  /** Un nouvel objet à chaque demande : chercher deux fois le même ISBN reste possible. */
  const [request, setRequest] = useState<{ isbn: string } | null>(null);

  // Œuvre choisie dans Reco ou dans les résultats d'une recherche. Lue au retour sur l'onglet : tant qu'il est caché,
  // les champs remplis ne s'affichent pas.
  useFocusEffect(
    useCallback(() => {
      const isbn = takeAddRequest();
      if (isbn) setRequest({ isbn });
    }, []),
  );

  const show = (id: string, added?: 'oui') => {
    onDone();
    router.push({ pathname: '/books/[id]', params: { id, added } });
  };
  const save = async (input: BookInput, cover: CoverChange) => {
    // Le bandeau a pu changer depuis le début de la saisie.
    const book = { ...input, collectionId };
    const matches = book.isbn ? await catalog.findByIsbn(book.isbn) : [];
    // Un doublon dans la collection choisie compte plus qu'un exemplaire ailleurs.
    const known = matches.find((match) => match.collectionId === collectionId) ?? matches[0];
    if (known) {
      const choice = await askAboutKnownIsbn(known);
      if (choice === 'cancel') return;
      if (choice === 'open') return show(known.id);
    }
    show(await catalog.create(book, cover.kind === 'replace' ? cover.uri : null), 'oui');
  };

  return (
    <BookForm
      defaults={{ ...emptyBook, collectionId }}
      cover={null}
      tab={{ header: <CollectionHeader />, top: <SearchCard onIsbn={(isbn) => setRequest({ isbn })} />, request }}
      onSubmit={save}
    />
  );
}

const CAMERA = { ios: 'camera', android: 'photo_camera' } as const;
const SEARCH = { ios: 'magnifyingglass', android: 'search' } as const;

/** Recherche sur internet, par mots ou par ISBN, tapés ou photographiés. */
function SearchCard({ onIsbn }: { onIsbn: (isbn: string) => void }) {
  const router = useRouter();
  const [words, setWords] = useState('');
  const [wordsError, setWordsError] = useState<string>();
  const [lines, setLines] = useState<string[]>([]);
  const [isbnText, setIsbnText] = useState('');
  const [isbnError, setIsbnError] = useState<string>();
  /** Photo en cours de lecture. */
  const [reading, setReading] = useState<'cover' | 'isbn' | null>(null);

  const open = (isbn: string) => {
    Keyboard.dismiss();
    setIsbnText('');
    setIsbnError(undefined);
    onIsbn(isbn);
  };
  const photographIsbn = async () => {
    setIsbnError(undefined);
    try {
      const photo = await readIsbnFromCamera(() => setReading('isbn'));
      if (photo.kind === 'found') open(photo.isbn);
      if (photo.kind === 'unreadable') {
        if (photo.doubtful) {
          setIsbnText(photo.doubtful);
          setIsbnError('Numéro mal lu : comparez-le au livre, corrigez-le, puis touchez la loupe.');
        } else setIsbnError('Aucun ISBN lu. Reculez à une vingtaine de centimètres et touchez le numéro à l’écran pour le rendre net, ou tapez-le.');
      }
    } catch (cause) {
      setIsbnError(errorMessage(cause));
    } finally {
      setReading(null);
    }
  };
  const searchIsbn = () => {
    // Le pavé numérique n'a pas de X, dernier caractère de certains ISBN anciens.
    const isbn = parseIsbn(isbnText) ?? parseIsbn(`${isbnText}X`);
    if (!isbn) return setIsbnError('ISBN incorrect : vérifiez les chiffres.');
    open(isbn);
  };
  const photographCover = async () => {
    setWordsError(undefined);
    try {
      const cover = await readCoverFromCamera(() => setReading('cover'));
      if (!cover) return;
      setLines(cover.lines);
      if (cover.lines.length) setWords(cover.chosen.join(' '));
      else setWordsError('Aucun texte lu sur la couverture. Reprenez la photo de face, sans reflet, ou tapez le titre.');
    } catch (cause) {
      setWordsError(errorMessage(cause));
    } finally {
      setReading(null);
    }
  };
  /** Ajoute ou retire une ligne lue, sans toucher au reste de la saisie. */
  const toggleLine = (line: string) => {
    setWordsError(undefined);
    setWords(words.includes(line) ? words.replace(line, ' ').replace(/\s+/g, ' ').trim() : `${words} ${line}`.trim());
  };
  const searchText = () => {
    if (!searchWords(words).length) return setWordsError('Tapez un titre ou un auteur.');
    Keyboard.dismiss();
    router.push({ pathname: '/search', params: { text: words.trim() } });
  };
  const busy = reading !== null;

  return (
    <Card title="Rechercher sur internet">
      <Field
        label="Titre, série, auteur ou tome"
        placeholder="blacksad 3"
        value={words}
        onChangeText={(value) => {
          setWords(value);
          setWordsError(undefined);
        }}
        returnKeyType="search"
        onSubmitEditing={searchText}
        error={wordsError}
        action={
          <>
            <IconButton icon={SEARCH} label="Chercher par titre ou auteur" onPress={searchText} />
            <IconButton icon={CAMERA} label="Photographier la couverture" disabled={busy} onPress={photographCover} />
          </>
        }
      />
      {reading === 'cover' ? <Body tone="muted">Lecture de la photo en cours…</Body> : null}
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
      <Field
        label="ISBN (sans le X final)"
        value={isbnText}
        onChangeText={(value) => {
          setIsbnText(value);
          setIsbnError(undefined);
        }}
        keyboardType="number-pad"
        returnKeyType="search"
        onSubmitEditing={searchIsbn}
        error={isbnError}
        action={
          <>
            <IconButton icon={SEARCH} label="Chercher par ISBN" onPress={searchIsbn} />
            <IconButton icon={CAMERA} label="Photographier l’ISBN" disabled={busy} onPress={photographIsbn} />
          </>
        }
      />
      {reading === 'isbn' ? <Body tone="muted">Lecture de la photo en cours…</Body> : null}
    </Card>
  );
}

function askAboutKnownIsbn({ title, collection }: KnownBook): Promise<'cancel' | 'open' | 'create'> {
  return new Promise((resolve) =>
    Alert.alert(
      'Œuvre déjà enregistrée',
      `« ${title} », dans la collection « ${collection} », porte le même ISBN.`,
      [
        { text: 'Annuler', style: 'cancel', onPress: () => resolve('cancel') },
        { text: 'Ajouter quand même', onPress: () => resolve('create') },
        { text: 'Ouvrir la fiche', onPress: () => resolve('open') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') },
    ),
  );
}

const styles = StyleSheet.create({ lines: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
