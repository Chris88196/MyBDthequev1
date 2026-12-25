import { toIsbn13 } from '@/services/isbn/isbn';

import { amazonCovers } from './amazonCover';
import { bnfSeriesUrl, parseBnfVolumes } from './bnf';
import { firstCover } from './bookLookup';
import { openLibraryCover } from './openLibrary';
import { seriesKey } from './seriesName';
import { parseWikipedia, wikipediaUrl } from './wikipedia';

interface Dependencies {
  getText: (url: string, timeout?: number) => Promise<string>;
  download: (url: string) => Promise<string>;
}

export interface SeriesFacts {
  /** Nombre d'albums parus. */
  total: number | null;
  /** Vrai si `total` est le plus grand tome connu de la BnF, qui peut avoir du retard. */
  atLeast: boolean;
  wikipediaUrl: string | null;
  /** Image téléchargée dans un fichier temporaire. */
  pictureUri: string | null;
  /** Une source n'a pas répondu : ce qui manque existe peut-être. */
  incomplete: boolean;
}

export type SeriesLookup = ReturnType<typeof createSeriesLookup>;

const BNF_TIMEOUT_MS = 30_000;
/** Éditions essayées pour trouver une couverture, à partir du tome 1. */
const MAX_EDITIONS = 6;

/** Renseigne une série d'après son nom, seule information envoyée avec l'ISBN de ses premiers tomes. */
export function createSeriesLookup({ getText, download }: Dependencies) {
  return async function findSeries(name: string, needsPicture: boolean): Promise<SeriesFacts> {
    const wikipedia = await ask(getText(wikipediaUrl(name)).then((body) => parseWikipedia(JSON.parse(body), name)));
    // La BnF est lente : elle n'est interrogée que s'il manque quelque chose.
    const bnf = wikipedia.answer?.total && !needsPicture
      ? null
      : await ask(getText(bnfSeriesUrl(name), BNF_TIMEOUT_MS).then(parseBnfVolumes));
    if (wikipedia.failed && bnf?.failed) throw new Error('Recherche impossible : vérifiez la connexion à internet, puis réessayez.');

    const volumes = (bnf?.answer ?? []).filter(({ series }) => seriesKey(series) === seriesKey(name));
    const pictureUri = needsPicture
      ? await firstCover(download, [...coversOf(volumes), ...(wikipedia.answer?.imageUrl ? [wikipedia.answer.imageUrl] : [])])
      : null;
    const lastVolume = Math.max(0, ...volumes.map(({ volume }) => volume)) || null;
    return {
      total: wikipedia.answer?.total ?? lastVolume,
      atLeast: !wikipedia.answer?.total,
      wikipediaUrl: wikipedia.answer?.url ?? null,
      pictureUri,
      incomplete: wikipedia.failed || (bnf?.failed ?? false),
    };
  };
}

/** Le tome 1 illustre le mieux la série ; les suivants le remplacent s'il n'a pas d'image. */
function coversOf(volumes: ReturnType<typeof parseBnfVolumes>): string[] {
  const french = (isbn: string | null) => (isbn && /^(?:9782|97910)/.test(toIsbn13(isbn)) ? 0 : 1);
  const editions = volumes
    .filter(({ volume, isbn }) => volume > 0 && isbn)
    .sort((a, b) => a.volume - b.volume || french(a.isbn) - french(b.isbn))
    .slice(0, MAX_EDITIONS);
  return [...new Set(editions.flatMap(({ isbn, coverUrls }) => [
    ...coverUrls, ...(isbn ? [openLibraryCover('isbn', toIsbn13(isbn)), ...amazonCovers(isbn)] : []),
  ]))];
}

const ask = <T>(answer: Promise<T>) =>
  answer.then((value) => ({ answer: value, failed: false }), () => ({ answer: null, failed: true }));
