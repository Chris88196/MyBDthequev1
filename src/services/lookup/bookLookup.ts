import { toIsbn13 } from '@/services/isbn/isbn';

import { bnfUrl, parseBnf } from './bnf';
import { openLibraryCover, openLibraryUrl, parseOpenLibrary } from './openLibrary';
import type { FoundBook, LookupResult } from './types';

interface Dependencies {
  /** Renvoie le texte de la réponse ; échoue si la source est injoignable ou refuse. */
  getText: (url: string) => Promise<string>;
  /** Télécharge une image dans un fichier temporaire ; échoue si elle n'existe pas. */
  download: (url: string) => Promise<string>;
}

export type BookLookup = ReturnType<typeof createBookLookup>;

/** Cherche un livre par ISBN. La BnF est prioritaire, Open Library complète. Seul l'ISBN est envoyé. */
export function createBookLookup({ getText, download }: Dependencies) {
  async function firstCover(urls: string[]): Promise<string | null> {
    for (const url of urls) {
      try {
        return await download(url);
      } catch {
        // Pas de couverture à cette adresse : on essaie la suivante.
      }
    }
    return null;
  }

  return async function findByIsbn(isbn: string): Promise<LookupResult | null> {
    const isbn13 = toIsbn13(isbn);
    const answers = await Promise.allSettled([
      getText(bnfUrl(isbn13)).then(parseBnf),
      getText(openLibraryUrl(isbn13)).then((body) => parseOpenLibrary(JSON.parse(body))),
    ]);
    const [bnf, openLibrary] = answers.map((answer) => (answer.status === 'fulfilled' ? answer.value : null));
    const main = bnf ?? openLibrary;
    if (!main) {
      // « Introuvable » n'est vrai que si toutes les sources ont répondu.
      if (answers.some((answer) => answer.status === 'rejected')) {
        throw new Error('Recherche impossible : vérifiez la connexion à internet, puis réessayez.');
      }
      return null;
    }
    const { coverUrls, ...book } = main;
    const urls = [...coverUrls, ...(main === bnf ? openLibrary?.coverUrls ?? [] : []), openLibraryCover('isbn', isbn13)];
    return { book: complete(book, openLibrary), coverUri: await firstCover([...new Set(urls)]) };
  };
}

function complete(book: LookupResult['book'], other: FoundBook | null | undefined): LookupResult['book'] {
  if (!other) return book;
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
