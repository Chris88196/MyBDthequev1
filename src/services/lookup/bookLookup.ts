import { toIsbn13 } from '@/services/isbn/isbn';

import { amazonCovers } from './amazonCover';
import { bnfUrl, parseBnf } from './bnf';
import { googleBackupUrl, googleUrl, parseGoogle } from './googleBooks';
import { openLibraryCover, openLibraryUrl, parseOpenLibrary } from './openLibrary';
import type { FoundBook, LookupResult } from './types';

interface Dependencies {
  /** Renvoie le texte de la réponse ; échoue si la source est injoignable ou refuse. */
  getText: (url: string) => Promise<string>;
  /** Télécharge une image dans un fichier temporaire ; échoue si elle n'existe pas. */
  download: (url: string) => Promise<string>;
}

export type BookLookup = ReturnType<typeof createBookLookup>;

const OFFLINE = 'Recherche impossible : vérifiez la connexion à internet, puis réessayez.';

/** Télécharge la première image disponible ; null s'il n'y en a aucune. */
export async function firstCover(download: Dependencies['download'], urls: string[]): Promise<string | null> {
  for (const url of urls) {
    try {
      return await download(url);
    } catch {
      // Pas de couverture à cette adresse : on essaie la suivante.
    }
  }
  return null;
}

/** Cherche un livre par ISBN. La BnF est prioritaire, Google la remplace, Open Library complète. Seul l'ISBN est envoyé. */
export function createBookLookup({ getText, download }: Dependencies) {
  const askCatalogs = (isbn13: string) =>
    Promise.all([
      ask(getText(bnfUrl(isbn13)).then(parseBnf)),
      ask(getText(openLibraryUrl(isbn13)).then((body) => parseOpenLibrary(JSON.parse(body)))),
    ]);
  const askGoogle = (isbn13: string) =>
    ask(getText(googleUrl(isbn13)).catch(() => getText(googleBackupUrl(isbn13))).then((body) => parseGoogle(body, isbn13)));
  const downloadCover = (isbn13: string, books: FoundBook[]) =>
    firstCover(download, [...new Set([
      ...books.flatMap((book) => book.coverUrls), openLibraryCover('isbn', isbn13), ...amazonCovers(isbn13),
    ])]);

  async function findByIsbn(isbn: string): Promise<LookupResult | null> {
    const isbn13 = toIsbn13(isbn);
    const [bnf, openLibrary] = await askCatalogs(isbn13);
    // Google n'est interrogé que si la BnF ne connaît pas le livre ou ne répond pas.
    const google = bnf.book ? null : await askGoogle(isbn13);
    const answers = [bnf, ...(google ? [google] : []), openLibrary];
    const [main, ...others] = answers.flatMap(({ book }) => (book ? [book] : []));
    if (!main) {
      if (answers.every(({ failed }) => failed)) {
        throw new Error(OFFLINE);
      }
      // « Introuvable » n'est vrai que si toutes les sources ont répondu.
      if (answers.some(({ failed }) => failed)) {
        throw new Error('Œuvre non trouvée, mais un catalogue n’a pas répondu. Réessayez plus tard, ou remplissez la fiche à la main.');
      }
      return null;
    }
    const { coverUrls: _, ...book } = main;
    return { book: others.reduce(complete, book), coverUri: await downloadCover(isbn13, [main, ...others]) };
  }

  /** Couverture seule, même si aucun catalogue ne connaît le livre ; null si aucune source n'en a. */
  async function findCover(isbn: string): Promise<string | null> {
    const isbn13 = toIsbn13(isbn);
    const answers = await askCatalogs(isbn13);
    const uri = await downloadCover(isbn13, answers.flatMap(({ book }) => (book ? [book] : [])));
    if (!uri && answers.every(({ failed }) => failed)) throw new Error(OFFLINE);
    return uri;
  }

  return { findByIsbn, findCover };
}

const ask = (answer: Promise<FoundBook | null>) =>
  answer.then((book) => ({ book, failed: false }), () => ({ book: null, failed: true }));

function complete(book: LookupResult['book'], other: FoundBook): LookupResult['book'] {
  return {
    ...book,
    // Série et tome vont ensemble : on ne mélange pas deux sources.
    ...(book.series ? {} : { series: other.series, volume: other.volume }),
    authors: book.authors.length ? book.authors : other.authors,
    publisher: book.publisher ?? other.publisher,
    year: book.year ?? other.year,
    summary: book.summary ?? other.summary,
  };
}
