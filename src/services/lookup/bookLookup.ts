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

export interface FoundParts {
  /** null si aucun catalogue ne connaît le livre. */
  book: LookupResult['book'] | null;
  coverUri: string | null;
  /** Un catalogue n'a pas répondu : ce qui manque existe peut-être. */
  incomplete: boolean;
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
  const downloadCover = (isbn13: string, books: FoundBook[], byIsbn: string[]) =>
    firstCover(download, [...new Set([
      ...books.flatMap((book) => book.coverUrls), ...byIsbn,
    ])]);

  /** Interroge les catalogues, puis réunit leurs réponses. */
  async function findBook(isbn13: string) {
    const [bnf, openLibrary] = await askCatalogs(isbn13);
    // Google n'est interrogé que si la BnF ne connaît pas le livre ou ne répond pas.
    const google = bnf.book ? null : await askGoogle(isbn13);
    const answers = [bnf, ...(google ? [google] : []), openLibrary];
    const books = answers.flatMap(({ book }) => (book ? [book] : []));
    const [main, ...others] = books;
    return {
      books,
      book: main ? others.reduce(complete, withoutCovers(main)) : null,
      failed: answers.some((answer) => answer.failed),
      offline: answers.every((answer) => answer.failed),
    };
  }

  async function findByIsbn(isbn: string): Promise<LookupResult | null> {
    const isbn13 = toIsbn13(isbn);
    const { books, book, failed, offline } = await findBook(isbn13);
    if (!book) {
      if (offline) throw new Error(OFFLINE);
      // « Introuvable » n'est vrai que si toutes les sources ont répondu.
      if (failed) {
        throw new Error('Œuvre non trouvée, mais un catalogue n’a pas répondu. Réessayez plus tard, ou remplissez la fiche à la main.');
      }
      return null;
    }
    return { book, coverUri: await downloadCover(isbn13, books, [openLibraryCover('isbn', isbn13), ...amazonCovers(isbn13)]) };
  }

  /**
   * Tout ce qui peut compléter une fiche. La couverture n'est cherchée que si elle manque, mais elle l'est même
   * quand aucun catalogue ne connaît le livre.
   */
  async function findMissing(isbn: string, needsCover: boolean): Promise<FoundParts> {
    const isbn13 = toIsbn13(isbn);
    const { books, book, failed, offline } = await findBook(isbn13);
    // Open Library en dernier : ses couvertures par ISBN sont limitées, ce qui ralentirait les longues mises à jour.
    const byIsbn = [...amazonCovers(isbn13), openLibraryCover('isbn', isbn13)];
    const coverUri = needsCover ? await downloadCover(isbn13, books, byIsbn) : null;
    if (offline && !coverUri) throw new Error(OFFLINE);
    return { book, coverUri, incomplete: failed };
  }

  return { findByIsbn, findMissing };
}

const withoutCovers = ({ coverUrls: _, ...book }: FoundBook): LookupResult['book'] => book;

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
